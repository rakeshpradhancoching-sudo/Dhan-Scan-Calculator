
const DB_KEY = "dhan_scan_customers_v1";
const ACTIVE_KEY = "dhan_scan_active_v1";

let customers = [];
let activeId = localStorage.getItem(ACTIVE_KEY) || null;
let cameraStream = null;
let capturedImage = false;

const $ = id => document.getElementById(id);

function loadData() {
  try {
    customers = JSON.parse(localStorage.getItem(DB_KEY)) || [];
    if (!Array.isArray(customers)) customers = [];
  } catch {
    customers = [];
  }
}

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
  return `${Number(value || 0).toFixed(2)} KG`;
}

function formatQuintal(value) {
  return `${(Number(value || 0) / 100).toFixed(3)} क्विंटल`;
}

function getActive() {
  return customers.find(c => c.id === activeId && !c.completed);
}

function getDone(customer) {
  return (customer.scans || []).reduce(
    (sum, scan) => sum + Number(scan.weight || 0),
    0
  );
}

function remainingKG(customer) {
  return Math.max(0, customer.targetKG - getDone(customer));
}

function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }

  const video = $("cameraVideo");
  if (video) video.srcObject = null;

  if ($("cameraMessage")) {
    $("cameraMessage").textContent = "कैमरा बंद है।";
  }
}

async function startCamera() {
  const customer = getActive();

  if (!customer) {
    alert("पहले ग्राहक रजिस्टर या चुनें।");
    return;
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    alert("इस ब्राउज़र में कैमरा उपलब्ध नहीं है। HTTPS वेबसाइट खोलें।");
    return;
  }

  try {
    stopCamera();

    cameraStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1920 },
        height: { ideal: 1080 }
      }
    });

    const video = $("cameraVideo");
    video.srcObject = cameraStream;
    await video.play();

    $("cameraMessage").textContent =
      "मशीन का डिस्प्ले कैमरे के सामने रखें और फोटो खींचें।";

    $("captureBtn").disabled = false;

  } catch (error) {
    console.error(error);

    let message = "कैमरा चालू नहीं हो पाया।";

    if (error.name === "NotAllowedError") {
      message = "कैमरा अनुमति नहीं मिली। ब्राउज़र सेटिंग में Camera Allow करें।";
    } else if (error.name === "NotFoundError") {
      message = "इस डिवाइस में कैमरा नहीं मिला।";
    } else if (error.name === "NotReadableError") {
      message = "कैमरा किसी दूसरे ऐप में इस्तेमाल हो रहा है।";
    }

    $("cameraMessage").textContent = message;
    alert(message);
  }
}

function capturePhoto() {
  const video = $("cameraVideo");
  const canvas = $("cameraCanvas");

  if (!cameraStream || !video.videoWidth) {
    alert("पहले कैमरा चालू करें।");
    return;
  }

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  const context = canvas.getContext("2d");
  context.drawImage(video, 0, 0, canvas.width, canvas.height);

  const imageData = canvas.toDataURL("image/jpeg", 0.92);

  $("capturedPreview").src = imageData;
  $("capturedPreview").hidden = false;

  capturedImage = true;
  $("confirmScanBtn").disabled = false;

  $("cameraMessage").textContent =
    "फोटो खींच ली गई है। डिस्प्ले देखकर वजन KG में लिखें।";
}

function addWeight(weightValue, source = "manual") {
  const customer = getActive();

  if (!customer) {
    alert("कोई सक्रिय ग्राहक नहीं है।");
    return false;
  }

  const weight = Number(weightValue);

  if (!Number.isFinite(weight) || weight <= 0) {
    alert("सही वजन दर्ज करें।");
    return false;
  }

  const remaining = remainingKG(customer);

  if (weight > remaining + 0.000001) {
    alert(
      `यह वजन बाकी मात्रा से ज्यादा है।\nबाकी मात्रा: ${formatKG(remaining)}`
    );
    return false;
  }

  customer.scans.push({
    id: Date.now().toString() + Math.random().toString(16).slice(2),
    weight: weight,
    source: source,
    time: new Date().toISOString()
  });

  if (remainingKG(customer) <= 0.000001) {
    customer.completed = true;
    customer.completedAt = new Date().toISOString();
    activeId = null;
    saveActive();
    stopCamera();
  }

  saveData();
  render();
  return true;
}

function confirmCapturedWeight() {
  if (!capturedImage) {
    alert("पहले मशीन की फोटो खींचें।");
    return;
  }

  const input = $("recognizedWeight");
  const success = addWeight(input.value, "camera");

  if (success) {
    input.value = "";
    $("capturedPreview").hidden = true;
    $("capturedPreview").src = "";
    capturedImage = false;
    $("confirmScanBtn").disabled = true;
  }
}

function registerCustomer() {
  const name = $("customerName").value.trim();
  const quintal = Number($("targetQuintal").value);

  if (!name) {
    alert("ग्राहक का नाम लिखें।");
    return;
  }

  if (!Number.isFinite(quintal) || quintal <= 0) {
    alert("सही लक्ष्य क्विंटल में लिखें।");
    return;
  }

  const customer = {
    id: Date.now().toString(),
    name: name,
    targetKG: quintal * 100,
    scans: [],
    completed: false,
    createdAt: new Date().toISOString()
  };

  customers.unshift(customer);
  activeId = customer.id;

  saveData();
  saveActive();

  $("customerName").value = "";
  $("targetQuintal").value = "";

  stopCamera();
  render();
}

function selectCustomer(id) {
  const customer = customers.find(c => c.id === id);

  if (!customer || customer.completed) {
    alert("यह ग्राहक का काम पूरा हो चुका है।");
    return;
  }

  activeId = id;
  saveActive();
  stopCamera();
  render();
}

function deleteScan(scanId) {
  const customer = getActive();

  if (!customer) return;

  if (!confirm("क्या यह वजन हटाना चाहते हैं?")) return;

  customer.scans = customer.scans.filter(s => s.id !== scanId);

  saveData();
  render();
}

function completeCustomer() {
  const customer = getActive();

  if (!customer) {
    alert("कोई सक्रिय ग्राहक नहीं है।");
    return;
  }

  const remaining = remainingKG(customer);

  let message = "क्या इस ग्राहक का काम पूरा करना चाहते हैं?";

  if (remaining > 0) {
    message += `\nअभी ${formatKG(remaining)} बाकी है।`;
  }

  if (!confirm(message)) return;

  customer.completed = true;
  customer.completedAt = new Date().toISOString();

  activeId = null;
  saveActive();
  saveData();

  stopCamera();
  render();
}

function render() {
  const active = getActive();

  $("customerCount").textContent = customers.length;

  const total = customers.reduce(
    (sum, customer) => sum + getDone(customer),
    0
  );

  $("totalWeight").textContent = formatKG(total);

  $("customerList").innerHTML = "";

  customers.forEach(customer => {
    const done = getDone(customer);
    const remaining = remainingKG(customer);

    const item = document.createElement("div");
    item.className = "customer-item";

    const info = document.createElement("div");

    const heading = document.createElement("strong");
    heading.textContent = customer.name;

    const details = document.createElement("div");
    details.textContent =
      `लक्ष्य: ${formatQuintal(customer.targetKG)} | जमा: ${formatKG(done)} | बाकी: ${formatKG(remaining)}`;

    const status = document.createElement("div");
    status.textContent = customer.completed ? "काम पूरा" : "काम बाकी";

    info.append(heading, details, status);
    item.appendChild(info);

    if (!customer.completed) {
      const selectButton = document.createElement("button");
      selectButton.textContent =
        customer.id === activeId ? "चालू ग्राहक" : "चुनें";

      selectButton.disabled = customer.id === activeId;
      selectButton.addEventListener("click", () => selectCustomer(customer.id));

      item.appendChild(selectButton);
    }

    $("customerList").appendChild(item);
  });

  $("workSection").hidden = !active;

  if (!active) {
    $("scanHistory").innerHTML = "";
    return;
  }

  const done = getDone(active);
  const remaining = remainingKG(active);

  $("activeName").textContent = active.name;
  $("targetDisplay").textContent = formatKG(active.targetKG);
  $("doneDisplay").textContent = formatKG(done);
  $("remainingDisplay").textContent = formatKG(remaining);
  $("quintalDisplay").textContent = formatQuintal(done);

  $("scanHistory").innerHTML = "";

  [...active.scans].reverse().forEach((scan, index) => {
    const item = document.createElement("div");
    item.className = "history-item";

    const info = document.createElement("span");
    const date = new Date(scan.time).toLocaleString("hi-IN");

    info.textContent =
      `${active.scans.length - index}. ${formatKG(scan.weight)} — ${date}`;

    item.appendChild(info);

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "हटाएं";
    deleteButton.addEventListener("click", () => deleteScan(scan.id));

    item.appendChild(deleteButton);
    $("scanHistory").appendChild(item);
  });
}

function showReport() {
  const lines = customers.map(customer => {
    const done = getDone(customer);

    return `${customer.name}\nलक्ष्य: ${formatKG(customer.targetKG)}\nजमा: ${formatKG(done)}\nबाकी: ${formatKG(remainingKG(customer))}\nस्थिति: ${customer.completed ? "पूरा" : "बाकी"}`;
  });

  alert(lines.length ? lines.join("\n\n") : "अभी कोई रिकॉर्ड नहीं है।");
}

function downloadPDF() {
  alert("PDF रिपोर्ट की सुविधा अगले चरण में जोड़ी जाएगी।");
}

$("registerBtn").addEventListener("click", registerCustomer);

$("addWeightBtn").addEventListener("click", () => {
  if (addWeight($("manualWeight").value, "manual")) {
    $("manualWeight").value = "";
  }
});

$("completeBtn").addEventListener("click", completeCustomer);

$("scanBtn").addEventListener("click", startCamera);
$("captureBtn").addEventListener("click", capturePhoto);
$("stopCameraBtn").addEventListener("click", stopCamera);
$("confirmScanBtn").addEventListener("click", confirmCapturedWeight);

$("reportBtn").addEventListener("click", showReport);
$("pdfBtn").addEventListener("click", downloadPDF);

loadData();
render();
