
const DB_KEY = "dhan_scan_customers_v1";

let customers = JSON.parse(
  localStorage.getItem(DB_KEY) || "[]"
);

let activeId = null;

function saveData() {
  localStorage.setItem(DB_KEY, JSON.stringify(customers));
}

function formatKG(value) {
  return Number(value).toFixed(2);
}

function getActive() {
  return customers.find(c => c.id === activeId);
}

function registerCustomer() {
  const name = document.getElementById("customerName").value.trim();
  const quintal = Number(document.getElementById("targetQuintal").value);

  if (!name || !Number.isFinite(quintal) || quintal <= 0) {
    alert("Sahi naam aur quintal daliye.");
    return;
  }

  customers.push({
    id: Date.now().toString(),
    name,
    targetKG: Math.round(quintal * 100 * 100) / 100,
    scans: [],
    completed: false,
    createdAt: new Date().toISOString()
  });

  saveData();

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
  render();
}

function getDone(customer) {
  return customer.scans.reduce((sum, scan) => sum + scan.weight, 0);
}

function addWeight(value) {
  const customer = getActive();

  if (!customer || customer.completed) {
    alert("Pehle active customer select karein.");
    return;
  }

  const weight = Number(value);

  if (!Number.isFinite(weight) || weight <= 0) {
    alert("Sahi weight daliye.");
    return;
  }

  const done = getDone(customer);
  const remaining = Math.round((customer.targetKG - done) * 100) / 100;

  if (weight > remaining + 0.001) {
    alert("Itna weight nahi jod sakte! Baaki hai: " +
      formatKG(remaining) + " KG");
    return;
  }

  customer.scans.push({
    id: Date.now().toString(),
    weight: Math.round(weight * 100) / 100,
    time: new Date().toISOString()
  });

  saveData();

  document.getElementById("manualWeight").value = "";

  if (getDone(customer) >= customer.targetKG - 0.001) {
    customer.completed = true;
    saveData();
    activeId = null;
    alert("🎉 Customer ka dhan poora nap gaya!");
  }

  render();
}

function deleteScan(scanId) {
  const customer = getActive();
  if (!customer || customer.completed) return;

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

  if (done < customer.targetKG - 0.001) {
    if (!confirm("Abhi " + formatKG(customer.targetKG - done) +
      " KG baaki hai. Kya phir bhi complete karna hai?")) {
      return;
    }
  }

  customer.completed = true;
  customer.completedAt = new Date().toISOString();

  saveData();
  activeId = null;
  render();
}

function render() {
  const list = document.getElementById("customerList");
  const section = document.getElementById("workSection");

  document.getElementById("customerCount").textContent =
    customers.length;

  const total = customers.reduce(
    (sum, c) => sum + getDone(c), 0
  );

  document.getElementById("totalWeight").textContent =
    formatKG(total) + " KG";

  list.innerHTML = "";

  if (customers.length === 0) {
    list.textContent = "Abhi koi customer register nahi hai.";
  }

  customers.slice().reverse().forEach(c => {
    const div = document.createElement("div");
    div.className = "customer-item";

    const title = document.createElement("b");
    title.textContent = c.name;

    const info = document.createElement("p");
    info.textContent =
      formatKG(getDone(c)) + " / " +
      formatKG(c.targetKG) + " KG (" +
      (c.completed ? "COMPLETE" : "BAAKI") + ")";

    const btn = document.createElement("button");
    btn.className = "secondary";
    btn.textContent = c.completed ? "Completed" : "Open Customer";
    btn.disabled = c.completed;
    btn.onclick = () => selectCustomer(c.id);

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

  document.getElementById("activeName").textContent = customer.name;
  document.getElementById("targetDisplay").textContent =
    formatKG(customer.targetKG) + " KG";
  document.getElementById("doneDisplay").textContent =
    formatKG(done) + " KG";
  document.getElementById("remainingDisplay").textContent =
    formatKG(remaining) + " KG";
  document.getElementById("quintalDisplay").textContent =
    (remaining / 100).toFixed(2) + " Quintal";

  const history = document.getElementById("scanHistory");
  history.innerHTML = "";

  customer.scans.forEach((scan, index) => {
    const div = document.createElement("div");
    div.className = "item";

    const info = document.createElement("span");
    info.textContent = "Scan " + (index + 1) +
      ": " + formatKG(scan.weight) + " KG";

    const btn = document.createElement("button");
    btn.className = "secondary";
    btn.textContent = "Delete";
    btn.onclick = () => deleteScan(scan.id);

    div.append(info, btn);
    history.appendChild(div);
  });

  document.getElementById("addWeightBtn").disabled = false;
}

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

render();
