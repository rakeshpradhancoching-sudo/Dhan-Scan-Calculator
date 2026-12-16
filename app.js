
const DB_KEY = "dhan_scan_customers_v1";
const ACTIVE_KEY = "dhan_scan_active_v1";

let customers = [];

try {
  const saved = JSON.parse(localStorage.getItem(DB_KEY) || "[]");
  customers = Array.isArray(saved) ? saved : [];
} catch (error) {
  customers = [];
}

let activeId = localStorage.getItem(ACTIVE_KEY) || null;

function saveData() {
  localStorage.setItem(DB_KEY, JSON.stringify(customers));
}

function saveActive() {
  if (activeId) {
    localStorage.setItem(ACTIVE_KEY, activeId);
  } else {
    localStorage.removeItem(ACTIVE_KEY);
  }
}

function formatKG(value) {
  return Number(value || 0).toFixed(2);
}

function formatQuintal(value) {
  return (Number(value || 0) / 100).toFixed(2);
}

function getActive() {
  return customers.find(c => c.id === activeId && !c.completed);
}

function getDone(customer) {
  return customer.scans.reduce(
    (sum, scan) => sum + Number(scan.weight || 0), 0
  );
}

function registerCustomer() {
  const name = document.getElementById("customerName").value.trim();
  const quintal = Number(document.getElementById("targetQuintal").value);

  if (!name || !Number.isFinite(quintal) || quintal <= 0) {
    alert("Sahi naam aur quintal daliye.");
    return;
  }

  const targetKG = Math.round(quintal * 100 * 100) / 100;

  const customer = {
    id: Date.now().toString(),
    name,
    targetKG,
    scans: [],
    completed: false,
    createdAt: new Date().toISOString()
  };

  customers.push(customer);
  activeId = customer.id;

  saveData();
  saveActive();

  document.getElementById("customerName").value = "";
  document.getElementById("targetQuintal").value = "";

  render();
  alert("Customer register ho gaya!");
}

function selectCustomer(id) {
  const customer = customers.find(c => c.id === id);

  if (!customer) return;

  if (customer.completed) {
    alert("Yeh customer pehle hi complete ho chuka hai.");
    return;
  }

  activeId = id;
  saveActive();
  render();
}

function addWeight(value) {
  const customer = getActive();

  if (!customer) {
    alert("Pehle active customer select karein.");
    return;
  }

  const weight = Number(value);

  if (!Number.isFinite(weight) || weight <= 0) {
    alert("Sahi weight daliye.");
    return;
  }

  const done = getDone(customer);
  const remaining = Math.max(
    0,
    Math.round((customer.targetKG - done) * 100) / 100
  );

  const cleanWeight = Math.round(weight * 100) / 100;

  if (cleanWeight > remaining) {
    alert(
      "Itna weight nahi jod sakte!\nBaaki hai: " +
      formatKG(remaining) + " KG"
    );
    return;
  }

  customer.scans.push({
    id: Date.now().toString(),
    weight: cleanWeight,
    time: new Date().toISOString()
  });

  const newDone = getDone(customer);

  if (newDone >= customer.targetKG - 0.001) {
    customer.completed = true;
    customer.completedAt = new Date().toISOString();
    activeId = null;
    saveActive();
    alert("🎉 Customer ka dhan poora nap gaya!");
  }

  saveData();

  document.getElementById("manualWeight").value = "";
  render();
}

function deleteScan(scanId) {
  const customer = getActive();

  if (!customer) return;

  if (!confirm("Kya yeh weight delete karna hai?")) return;

  customer.scans = customer.scans.filter(
    scan => scan.id !== scanId
  );

  saveData();
  render();
}

function completeCustomer() {
  const customer = getActive();

  if (!customer) return;

  const done = getDone(customer);
  const remaining = Math.max(0, customer.targetKG - done);

  if (remaining > 0.001) {
    if (!confirm(
      "Abhi " + formatKG(remaining) +
      " KG baaki hai. Kya phir bhi complete karna hai?"
    )) {
      return;
    }
  }

  customer.completed = true;
  customer.completedAt = new Date().toISOString();

  activeId = null;

  saveData();
  saveActive();
  render();

  alert("Customer ka kaam complete ho gaya!");
}

function render() {
  const list = document.getElementById("customerList");
  const section = document.getElementById("workSection");

  document.getElementById("customerCount").textContent =
    customers.length;

  const total = customers.reduce(
    (sum, customer) => sum + getDone(customer), 0
  );

  document.getElementById("totalWeight").textContent =
    formatKG(total) + " KG";

  list.innerHTML = "";

  if (customers.length === 0) {
    list.textContent = "Abhi koi customer register nahi hai.";
  }

  customers.slice().reverse().forEach(customer => {
    const div = document.createElement("div");
    div.className = "customer-item";

    const title = document.createElement("b");
    title.textContent = customer.name;

    const done = getDone(customer);
    const remaining = Math.max(0, customer.targetKG - done);

    const info = document.createElement("p");
    info.textContent =
      formatKG(done) + " / " +
      formatKG(customer.targetKG) + " KG | Baaki: " +
      formatKG(remaining) + " KG | " +
      (customer.completed ? "COMPLETE" : "BAAKI");

    const btn = document.createElement("button");
    btn.className = "secondary";

    btn.textContent = customer.completed
      ? "Completed"
      : "Open Customer";

    btn.disabled = customer.completed;
    btn.onclick = () => selectCustomer(customer.id);

    div.append(title, info, btn);
    list.appendChild(div);
  });

  const customer = getActive();

  if (!customer) {
    section.hidden = true;
    return;
  }

  section.hidden = false;

  const done = getDone(customer);
  const remaining = Math.max(0, customer.targetKG - done);

  document.getElementById("activeName").textContent =
    customer.name;

  document.getElementById("targetDisplay").textContent =
    formatKG(customer.targetKG) + " KG";

  document.getElementById("doneDisplay").textContent =
    formatKG(done) + " KG";

  document.getElementById("remainingDisplay").textContent =
    formatKG(remaining) + " KG";

  document.getElementById("quintalDisplay").textContent =
    formatQuintal(done) + " Quintal";

  const history = document.getElementById("scanHistory");
  history.innerHTML = "";

  if (customer.scans.length === 0) {
    history.textContent = "Abhi koi weight nahi joda gaya hai.";
  }

  customer.scans.forEach((scan, index) => {
    const div = document.createElement("div");
    div.className = "item";

    const info = document.createElement("span");

    const date = new Date(scan.time);
    const dateText = Number.isNaN(date.getTime())
      ? ""
      : date.toLocaleString("en-IN");

    info.textContent =
      "Weight " + (index + 1) + ": " +
      formatKG(scan.weight) + " KG" +
      (dateText ? " | " + dateText : "");

    const btn = document.createElement("button");
    btn.className = "secondary";
    btn.textContent = "Delete";
    btn.onclick = () => deleteScan(scan.id);

    div.append(info, btn);
    history.appendChild(div);
  });

  document.getElementById("addWeightBtn").disabled = false;
  document.getElementById("manualWeight").disabled = false;
}

// BUTTON CONNECTIONS

document.getElementById("registerBtn").onclick =
  registerCustomer;

document.getElementById("addWeightBtn").onclick = () => {
  addWeight(document.getElementById("manualWeight").value);
};

document.getElementById("completeBtn").onclick =
  completeCustomer;

document.getElementById("scanBtn").onclick = () => {
  alert("Camera scanner agle step mein jodenge.");
};

document.getElementById("reportBtn").onclick = () => {
  alert("Report system agle step mein jodenge.");
};

document.getElementById("pdfBtn").onclick = () => {
  alert("PDF report agle step mein jodenge.");
};

// START APP

if (activeId && !customers.some(
  c => c.id === activeId && !c.completed
)) {
  activeId = null;
  saveActive();
}

render();
