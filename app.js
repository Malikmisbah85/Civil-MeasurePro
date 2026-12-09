const API_BASE = 'http://localhost:5000/api';

let currentUser = null;
let isGuestMode = false;
let liveRates = [];
let latestCalculatedEstimate = null;
let activeRateFilter = 'ALL';
let userSelectedRates = {};
let combinedBoqItems = [];

const MATERIAL_IMAGES = {
  Cement: 'https://encrypted-tbn1.gstatic.com/licensed-image?q=tbn:ANd9GcQMV7fqiLm8OSU9-PAujJA_EoM6jsO9G9XvsP13d7kgxmJcbDnILCHnapcDRMfhUwf47Q45AW41yTxi5WE',
  Steel: 'https://encrypted-tbn1.gstatic.com/licensed-image?q=tbn:ANd9GcQMV7fqiLm8OSU9-PAujJA_EoM6jsO9G9XvsP13d7kgxmJcbDnILCHnapcDRMfhUwf47Q45AW41yTxi5WE',
  Bricks: 'https://encrypted-tbn1.gstatic.com/licensed-image?q=tbn:ANd9GcQIAKvf_DVTLLdXDhUBZ6GU4yvuVR_i6al1G9DQIdWzeBgNd2N4bwBsr8sEEYzrvCY9ktNj78dsHaue3z8',
  Sand: 'https://encrypted-tbn3.gstatic.com/licensed-image?q=tbn:ANd9GcQjpYmu2JLeFIKbGWzA4VW3KUhNS9gZgzRMxEDcGVnAw4a6Pli6jq40fywmnU1NUuoAO5EW5IcwkY9Vn7o',
  Crush: 'https://encrypted-tbn3.gstatic.com/licensed-image?q=tbn:ANd9GcS4Zx057MDR4kL1ihtSuDravsCQH5NE0LsL0xZdsQkJ3j3Hf2Cg9UdwRL9yu_Zd_IesB6IYG9pDsZkfLHA'
};

document.addEventListener('DOMContentLoaded', () => {
  try {
    const savedUser = localStorage.getItem('cmp_user');
    if (savedUser) {
      currentUser = JSON.parse(savedUser);
      isGuestMode = false;
      enterWorkspace();
    }
  } catch (_) {}

  setupAuthListeners();
  setupNavigationListeners();
  setupCalculatorListeners();
  setupRatesListeners();
  setupProjectsListeners();
  setupAdminListeners();
});

function replayAnimation(el, className) {
  if (!el) return;
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

function showAlert(message, type = 'success') {
  const box = document.getElementById('globalAlertBox');
  if (!box) return;
  box.innerHTML = `
    <div class="alert alert-${type} alert-dismissible fade show shadow-sm rounded-3 cmp-panel-reveal" role="alert">
      <strong>${type === 'danger' ? 'Alert:' : 'Info:'}</strong> ${message}
      <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    </div>
  `;
}

function resetCalculatorState() {
  latestCalculatedEstimate = null;
  userSelectedRates = {};
  combinedBoqItems = [];

  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val;
  };

  setVal('projName', '');
  setVal('projLocation', '');

  const workType = document.getElementById('workType');
  if (workType) {
    workType.value = 'AllInOne';
    applyWorkTypeUI('AllInOne');
  }

  setVal('mixRatio', '1:2:4');
  setVal('dimLength', '20');
  setVal('dimWidth', '15');
  setVal('dimThickness', '0.5');
  setVal('aioConcL', '30');
  setVal('aioConcW', '25');
  setVal('aioConcH', '0.5');
  setVal('aioBrickL', '120');
  setVal('aioBrickW', '0.75');
  setVal('aioBrickH', '11');
  setVal('aioPlastL', '240');
  setVal('aioPlastH', '11');
  setVal('aioPlastT', '0.05');
  setVal('aioFloorL', '45');
  setVal('aioFloorW', '30');
  setVal('wastagePercent', '6');
  setVal('allocatedBudget', '1500000');

  const saveBtn = document.getElementById('saveProjectBtn');
  if (saveBtn) saveBtn.disabled = true;

  renderCombinedBoqUI();
  updateActiveCalculatorRatesStrip();
}

function promptRegistrationForGuest(actionTitle, actionDesc) {
  document.getElementById('authRequiredTitle').textContent = actionTitle;
  document.getElementById('authRequiredMessage').textContent = actionDesc;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('authRequiredModal')).show();
}

function exitToAuthScreen(defaultToSignup = false) {
  isGuestMode = false;
  currentUser = null;
  try { localStorage.removeItem('cmp_user'); } catch (_) {}
  resetCalculatorState();

  document.getElementById('appWorkspace').style.display = 'none';
  document.getElementById('navTabs').style.display = 'none';
  document.getElementById('userNavControls').style.display = 'none';
  const authSec = document.getElementById('authSection');
  authSec.style.display = 'flex';
  replayAnimation(authSec, 'cmp-section-anim');

  if (defaultToSignup) document.getElementById('showSignupTab').click();
  else document.getElementById('showLoginTab').click();
}

function setupAuthListeners() {
  const showLoginTab = document.getElementById('showLoginTab');
  const showSignupTab = document.getElementById('showSignupTab');
  const loginForm = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');

  showLoginTab.addEventListener('click', () => {
    showLoginTab.classList.add('active');
    showSignupTab.classList.remove('active');
    loginForm.style.display = 'block';
    signupForm.style.display = 'none';
    replayAnimation(loginForm, 'cmp-form-swap');
  });

  showSignupTab.addEventListener('click', () => {
    showSignupTab.classList.add('active');
    showLoginTab.classList.remove('active');
    signupForm.style.display = 'block';
    loginForm.style.display = 'none';
    replayAnimation(signupForm, 'cmp-form-swap');
  });

  document.getElementById('guestModeBtn').addEventListener('click', async () => {
    currentUser = null;
    isGuestMode = true;
    try { localStorage.removeItem('cmp_user'); } catch (_) {}
    await enterWorkspace();
    showAlert('Guest Mode active!', 'info');
  });

  document.getElementById('guestUpgradeBtn').addEventListener('click', () => exitToAuthScreen(true));
  document.getElementById('modalGoToSignupBtn').addEventListener('click', () => {
    bootstrap.Modal.getInstance(document.getElementById('authRequiredModal')).hide();
    exitToAuthScreen(true);
  });
  document.getElementById('modalGoToLoginBtn').addEventListener('click', () => {
    bootstrap.Modal.getInstance(document.getElementById('authRequiredModal')).hide();
    exitToAuthScreen(false);
  });

  signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      fullName: document.getElementById('signupName').value,
      email: document.getElementById('signupEmail').value,
      password: document.getElementById('signupPassword').value,
      role: document.getElementById('signupRole').value
    };
    try {
      const res = await fetch(`${API_BASE}/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Signup failed');
      currentUser = data.user || data;
      isGuestMode = false;
      try { localStorage.setItem('cmp_user', JSON.stringify(currentUser)); } catch (_) {}
      await enterWorkspace();
      showAlert(`Welcome ${currentUser.FullName || currentUser.email}!`);
    } catch (err) {
      showAlert(err.message, 'danger');
    }
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      email: document.getElementById('loginEmail').value,
      password: document.getElementById('loginPassword').value
    };
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      currentUser = data.user || data;
      isGuestMode = false;
      try { localStorage.setItem('cmp_user', JSON.stringify(currentUser)); } catch (_) {}
      await enterWorkspace();
      showAlert(`Welcome back, ${currentUser.FullName || currentUser.email}!`);
    } catch (err) {
      showAlert(err.message, 'danger');
    }
  });

  document.getElementById('logoutBtn').addEventListener('click', () => {
    exitToAuthScreen(false);
    showAlert('Logged out.', 'info');
  });
}

async function enterWorkspace() {
  document.getElementById('authSection').style.display = 'none';
  const workspace = document.getElementById('appWorkspace');
  workspace.style.display = 'block';
  replayAnimation(workspace, 'cmp-section-anim');
  document.getElementById('navTabs').style.display = 'flex';
  document.getElementById('userNavControls').style.display = 'flex';

  resetCalculatorState();

  const guestBanner = document.getElementById('guestNoticeBanner');
  const guestPdfBtn = document.getElementById('guestPdfGateBtn');

  if (isGuestMode) {
    document.getElementById('navUserBadge').textContent = 'Guest Mode';
    document.getElementById('logoutBtnText').textContent = 'Login';
    document.getElementById('adminNavTab').style.display = 'none';
    guestBanner.style.setProperty('display', 'flex', 'important');
    guestPdfBtn.style.display = 'inline-block';
  } else {
    const displayName = currentUser?.FullName || currentUser?.email || 'Engineer';
    const role = (currentUser?.Role || 'user').toLowerCase();
    document.getElementById('navUserBadge').textContent = `${displayName} (${role.toUpperCase()})`;
    document.getElementById('logoutBtnText').textContent = 'Logout';
    guestBanner.style.setProperty('display', 'none', 'important');
    guestPdfBtn.style.display = 'none';
    document.getElementById('adminNavTab').style.display = role === 'admin' ? 'block' : 'none';
  }

  switchSection('calculatorsSection');
  await fetchRatesFromDB();

  if (!isGuestMode && currentUser?.UserID) {
    await loadProjects();
    if ((currentUser.Role || '').toLowerCase() === 'admin') await loadAdminOverview();
  }
}

function switchSection(targetId) {
  document.querySelectorAll('#navTabs .nav-link').forEach((l) => {
    l.classList.toggle('active', l.getAttribute('data-section') === targetId);
  });
  document.querySelectorAll('.app-section').forEach((sec) => {
    const active = sec.id === targetId;
    sec.style.display = active ? 'block' : 'none';
    if (active) replayAnimation(sec, 'cmp-section-anim');
  });
}

function setupNavigationListeners() {
  document.querySelectorAll('#navTabs .nav-link').forEach((link) => {
    link.addEventListener('click', async (e) => {
      e.preventDefault();
      const targetId = link.getAttribute('data-section');
      if (isGuestMode && targetId === 'projectsSection') {
        promptRegistrationForGuest('Register to Track Projects', 'Projects save aur track karne ke liye login/register karein.');
        return;
      }
      switchSection(targetId);
      if (targetId === 'ratesSection') await fetchRatesFromDB();
      if (targetId === 'projectsSection' && !isGuestMode) await loadProjects();
      if (targetId === 'adminSection' && (currentUser?.Role || '').toLowerCase() === 'admin') await loadAdminOverview();
    });
  });
}

function getLowestRateForCategory(category) {
  const matches = (liveRates || []).filter(
    (r) => r.MaterialCategory && r.MaterialCategory.toLowerCase() === category.toLowerCase() && Number(r.RatePKR) > 0
  );
  if (!matches.length) return null;
  matches.sort((a, b) => Number(a.RatePKR) - Number(b.RatePKR));
  return matches[0];
}

function getActiveRateForCategory(category) {
  const key = category.toLowerCase();
  if (userSelectedRates[key]) {
    const found = (liveRates || []).find((r) => r.RateID === userSelectedRates[key].RateID);
    if (found) return found;
  }
  return getLowestRateForCategory(category);
}

function updateActiveCalculatorRatesStrip() {
  const strip = document.getElementById('activeCalculatorRatesStrip');
  const resetBtn = document.getElementById('resetSelectedRatesBtn');
  if (!strip) return;
  if (resetBtn) resetBtn.style.display = Object.keys(userSelectedRates).length > 0 ? 'inline-block' : 'none';

  const cats = ['Cement', 'Steel', 'Bricks', 'Sand', 'Crush'];
  strip.innerHTML = cats.map((cat) => {
    const obj = getActiveRateForCategory(cat);
    if (!obj) return `<span class="badge bg-secondary">${cat}: N/A</span>`;
    return `<span class="badge bg-dark">${cat}: ${obj.BrandOrSupplier} (Rs. ${Number(obj.RatePKR).toLocaleString()})</span>`;
  }).join('');
}

window.useRateInCalculator = function (rateId) {
  const rateObj = (liveRates || []).find((r) => r.RateID === rateId);
  if (!rateObj) return;
  userSelectedRates[rateObj.MaterialCategory.toLowerCase()] = rateObj;
  updateActiveCalculatorRatesStrip();
  renderRatesUI();
  switchSection('calculatorsSection');
  runCivilCalculation();
  showAlert(`Applied ${rateObj.BrandOrSupplier} (Rs. ${Number(rateObj.RatePKR).toLocaleString()})`);
};

function applyWorkTypeUI(type) {
  const wastageInput = document.getElementById('wastagePercent');
  const wastageHint = document.getElementById('wastageHint');
  const thicknessCol = document.getElementById('thicknessCol');
  const mixRatioGroup = document.getElementById('mixRatioGroup');
  const allInOnePanel = document.getElementById('allInOnePanel');
  const singleFields = document.querySelectorAll('.single-dim-field');

  if (type === 'AllInOne') {
    wastageInput.value = 6;
    wastageHint.textContent = '6%';
    mixRatioGroup.style.display = 'block';
    allInOnePanel.style.display = 'block';
    replayAnimation(allInOnePanel, 'cmp-panel-reveal');
    singleFields.forEach((el) => (el.style.display = 'none'));
  } else {
    allInOnePanel.style.display = 'none';
    singleFields.forEach((el) => {
      el.style.display = 'block';
      replayAnimation(el, 'cmp-panel-reveal');
    });
    thicknessCol.style.display = (type === 'Flooring' || type === 'Area') ? 'none' : 'block';
    mixRatioGroup.style.display = (type === 'Flooring' || type === 'Area') ? 'none' : 'block';
  }
}

function setupCalculatorListeners() {
  const workTypeSelect = document.getElementById('workType');
  workTypeSelect.addEventListener('change', () => applyWorkTypeUI(workTypeSelect.value));
  document.getElementById('clearCalculatorBtn').addEventListener('click', () => { resetCalculatorState(); showAlert('Reset done.', 'info'); });
  document.getElementById('quickSyncRatesBtn').addEventListener('click', triggerLiveScrape);
  document.getElementById('resetSelectedRatesBtn').addEventListener('click', () => {
    userSelectedRates = {};
    updateActiveCalculatorRatesStrip();
    renderRatesUI();
    if (latestCalculatedEstimate) runCivilCalculation();
  });
  document.getElementById('estimatorForm').addEventListener('submit', (e) => { e.preventDefault(); runCivilCalculation(); });
  document.getElementById('addToCombinedBoqBtn').addEventListener('click', () => {
    combinedBoqItems.push(computeCurrentFormCalculation());
    renderCombinedBoqUI();
    buildMergedEstimateFromBoq();
  });
  document.getElementById('clearCombinedBoqBtn').addEventListener('click', () => {
    combinedBoqItems = [];
    renderCombinedBoqUI();
    runCivilCalculation();
  });
  document.getElementById('guestPdfGateBtn').addEventListener('click', () => {
    promptRegistrationForGuest('Register for PDF', 'PDF download ke liye account banayein.');
  });
  document.getElementById('saveProjectBtn').addEventListener('click', async () => {
    if (isGuestMode || !currentUser) {
      promptRegistrationForGuest('Register to Save', 'Project save karne ke liye login/register karein.');
      return;
    }
    if (!latestCalculatedEstimate) return;
    latestCalculatedEstimate.UserID = currentUser.UserID;
    try {
      const res = await fetch(`${API_BASE}/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(latestCalculatedEstimate)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      showAlert('Project saved!');
      document.getElementById('saveProjectBtn').disabled = true;
      await loadProjects();
    } catch (err) {
      showAlert(err.message, 'danger');
    }
  });
}

function renderCombinedBoqUI() {
  const box = document.getElementById('combinedBoqBox');
  const list = document.getElementById('combinedBoqList');
  const countEl = document.getElementById('combinedBoqCount');
  if (!box || !list) return;
  if (!combinedBoqItems.length) { box.style.display = 'none'; return; }
  box.style.display = 'block';
  replayAnimation(box, 'cmp-panel-reveal');
  countEl.textContent = combinedBoqItems.length;
  list.innerHTML = combinedBoqItems.map((item, i) => `
    <li class="list-group-item d-flex justify-content-between px-2 py-1">
      <span>${i + 1}. ${item.workLabel}</span>
      <strong class="text-orange">Rs. ${item.estimatedCost.toLocaleString()}</strong>
    </li>
  `).join('');
}

function computeCurrentFormCalculation() {
  const workType = document.getElementById('workType').value;
  const mixRatio = document.getElementById('mixRatio').value;
  const L = parseFloat(document.getElementById('dimLength').value) || 0;
  const W = parseFloat(document.getElementById('dimWidth').value) || 0;
  const T = parseFloat(document.getElementById('dimThickness').value) || 0;
  const wastagePercent = parseFloat(document.getElementById('wastagePercent').value) || 0;

  const cementRate = Number(getActiveRateForCategory('Cement')?.RatePKR || 0);
  const sandRatePerCft = Number(getActiveRateForCategory('Sand')?.RatePKR || 0) / 100;
  const crushRatePerCft = Number(getActiveRateForCategory('Crush')?.RatePKR || 0) / 100;
  const brickRatePerUnit = Number(getActiveRateForCategory('Bricks')?.RatePKR || 0) / 1000;
  const steelRatePerKg = Number(getActiveRateForCategory('Steel')?.RatePKR || 0) / 1000;

  let netQty = 0, unit = 'CFT', workLabel = workType, extraDims = { L, W, T, mixRatio };
  const breakdown = [];

  if (workType === 'AllInOne') {
    const concL = parseFloat(document.getElementById('aioConcL').value) || 0;
    const concW = parseFloat(document.getElementById('aioConcW').value) || 0;
    const concH = parseFloat(document.getElementById('aioConcH').value) || 0;
    const brickL = parseFloat(document.getElementById('aioBrickL').value) || 0;
    const brickW = parseFloat(document.getElementById('aioBrickW').value) || 0;
    const brickH = parseFloat(document.getElementById('aioBrickH').value) || 0;
    const plastL = parseFloat(document.getElementById('aioPlastL').value) || 0;
    const plastH = parseFloat(document.getElementById('aioPlastH').value) || 0;
    const plastT = parseFloat(document.getElementById('aioPlastT').value) || 0;
    const floorL = parseFloat(document.getElementById('aioFloorL').value) || 0;
    const floorW = parseFloat(document.getElementById('aioFloorW').value) || 0;

    const concNet = concL * concW * concH;
    const brickNet = brickL * brickW * brickH;
    const plastNet = plastL * plastH * plastT;
    const floorNet = floorL * floorW;
    extraDims = { concrete: `${concL}x${concW}x${concH}`, brickwork: `${brickL}x${brickW}x${brickH}`, plastering: `${plastL}x${plastH}x${plastT}`, flooring: `${floorL}x${floorW}`, mixRatio };

    const factor = 1 + wastagePercent / 100;
    const concVol = concNet * factor, brickVol = brickNet * factor, plastVol = plastNet * factor, floorArea = floorNet * factor;
    netQty = concNet + brickNet + plastNet + floorNet;
    unit = 'Combined';
    workLabel = 'All-in-One Complete Construction';

    const parts = mixRatio.split(':').map(Number);
    const sumParts = parts.reduce((a, b) => a + b, 0) || 7;
    const concDry = concVol * 1.54;
    const cementBags = Math.ceil(((parts[0] / sumParts) * concDry) / 1.25)
      + Math.ceil(((brickVol * 0.25 * 1.33) / 7) / 1.25)
      + Math.ceil(((plastVol * 1.33) / 5) / 1.25)
      + Math.ceil(((floorArea * 0.12 * 1.54) / 7) / 1.25);
    const steelKg = Math.ceil(concVol * 3.7);
    const bricks = Math.ceil(brickVol * 13.5);
    const sandCft = Number((((parts[1] / sumParts) * concDry) + ((brickVol * 0.25 * 1.33) * 6 / 7) + ((plastVol * 1.33) * 4 / 5) + ((floorArea * 0.12 * 1.54) * 6 / 7)).toFixed(2));
    const crushCft = Number((((parts[2] || 4) / sumParts) * concDry).toFixed(2));

    breakdown.push(
      { material: 'Total Cement', quantity: cementBags, unit: 'Bags', rate: cementRate, cost: Math.round(cementBags * cementRate) },
      { material: 'Steel Saria', quantity: steelKg, unit: 'kg', rate: Number(steelRatePerKg.toFixed(2)), cost: Math.round(steelKg * steelRatePerKg) },
      { material: 'Bricks', quantity: bricks, unit: 'Bricks', rate: Number(brickRatePerUnit.toFixed(2)), cost: Math.round(bricks * brickRatePerUnit) },
      { material: 'Total Sand', quantity: sandCft, unit: 'CFT', rate: Number(sandRatePerCft.toFixed(2)), cost: Math.round(sandCft * sandRatePerCft) },
      { material: 'Crush', quantity: crushCft, unit: 'CFT', rate: Number(crushRatePerCft.toFixed(2)), cost: Math.round(crushCft * crushRatePerCft) },
      { material: 'Floor / Plot Area', quantity: Number(floorArea.toFixed(2)), unit: 'Sq.Ft', rate: 0, cost: 0 }
    );
  } else if (workType === 'Flooring' || workType === 'Area') {
    netQty = L * W;
    unit = 'Sq.Ft';
    const total = netQty * (1 + wastagePercent / 100);
    if (workType === 'Flooring') {
      const bed = total * 0.12 * 1.54;
      const bags = Math.ceil((bed / 7) / 1.25);
      const sand = Number(((bed * 6) / 7).toFixed(2));
      breakdown.push(
        { material: 'Cement', quantity: bags, unit: 'Bags', rate: cementRate, cost: Math.round(bags * cementRate) },
        { material: 'Sand', quantity: sand, unit: 'CFT', rate: Number(sandRatePerCft.toFixed(2)), cost: Math.round(sand * sandRatePerCft) }
      );
    } else {
      breakdown.push({ material: 'Marla Equivalent', quantity: Number((total / 272.25).toFixed(2)), unit: 'Marla', rate: 0, cost: 0 });
    }
  } else {
    netQty = L * W * T;
    unit = 'CFT';
    const total = netQty * (1 + wastagePercent / 100);
    if (workType === 'Concrete') {
      const dry = total * 1.54;
      const parts = mixRatio.split(':').map(Number);
      const sum = parts.reduce((a, b) => a + b, 0) || 7;
      const bags = Math.ceil(((parts[0] / sum) * dry) / 1.25);
      const sand = Number(((parts[1] / sum) * dry).toFixed(2));
      const crush = Number((((parts[2] || 4) / sum) * dry).toFixed(2));
      const steel = Math.ceil(total * 3.7);
      breakdown.push(
        { material: 'Cement', quantity: bags, unit: 'Bags', rate: cementRate, cost: Math.round(bags * cementRate) },
        { material: 'Sand', quantity: sand, unit: 'CFT', rate: Number(sandRatePerCft.toFixed(2)), cost: Math.round(sand * sandRatePerCft) },
        { material: 'Crush', quantity: crush, unit: 'CFT', rate: Number(crushRatePerCft.toFixed(2)), cost: Math.round(crush * crushRatePerCft) },
        { material: 'Steel', quantity: steel, unit: 'kg', rate: Number(steelRatePerKg.toFixed(2)), cost: Math.round(steel * steelRatePerKg) }
      );
    } else if (workType === 'Brickwork') {
      const bricks = Math.ceil(total * 13.5);
      const mortar = total * 0.25 * 1.33;
      const bags = Math.ceil((mortar / 7) / 1.25);
      const sand = Number(((mortar * 6) / 7).toFixed(2));
      breakdown.push(
        { material: 'Bricks', quantity: bricks, unit: 'Bricks', rate: Number(brickRatePerUnit.toFixed(2)), cost: Math.round(bricks * brickRatePerUnit) },
        { material: 'Cement', quantity: bags, unit: 'Bags', rate: cementRate, cost: Math.round(bags * cementRate) },
        { material: 'Sand', quantity: sand, unit: 'CFT', rate: Number(sandRatePerCft.toFixed(2)), cost: Math.round(sand * sandRatePerCft) }
      );
    } else {
      const dry = total * 1.33;
      const bags = Math.ceil((dry / 5) / 1.25);
      const sand = Number(((dry * 4) / 5).toFixed(2));
      breakdown.push(
        { material: 'Cement', quantity: bags, unit: 'Bags', rate: cementRate, cost: Math.round(bags * cementRate) },
        { material: 'Sand', quantity: sand, unit: 'CFT', rate: Number(sandRatePerCft.toFixed(2)), cost: Math.round(sand * sandRatePerCft) }
      );
    }
  }

  const totalQtyWithWastage = netQty * (1 + wastagePercent / 100);
  const estimatedCost = breakdown.reduce((s, x) => s + Number(x.cost || 0), 0);
  return { workType, workLabel, extraDims, netQty, wastagePercent, totalQtyWithWastage, unit, breakdown, estimatedCost };
}

function buildMergedEstimateFromBoq() {
  const projName = document.getElementById('projName').value.trim() || 'Unified Project';
  const projLocation = document.getElementById('projLocation').value.trim();
  const allocatedBudget = parseFloat(document.getElementById('allocatedBudget').value) || 0;
  let netQty = 0, totalQtyWithWastage = 0, estimatedCost = 0;
  const breakdown = [];
  combinedBoqItems.forEach((i) => {
    netQty += i.netQty;
    totalQtyWithWastage += i.totalQtyWithWastage;
    estimatedCost += i.estimatedCost;
    i.breakdown.forEach((b) => breakdown.push({ ...b, material: `[${i.workLabel}] ${b.material}` }));
  });
  renderCalculationReport({ projName, projLocation, workType: `Combined (${combinedBoqItems.length})`, dimensionsJson: '{}', netQty, wastagePercent: 6, totalQtyWithWastage, unit: 'Combined', allocatedBudget, estimatedCost, breakdown });
}

function runCivilCalculation() {
  if (combinedBoqItems.length > 0) { buildMergedEstimateFromBoq(); return; }
  const projName = document.getElementById('projName').value.trim() || 'Construction Estimate';
  const projLocation = document.getElementById('projLocation').value.trim();
  const allocatedBudget = parseFloat(document.getElementById('allocatedBudget').value) || 0;
  const calc = computeCurrentFormCalculation();
  renderCalculationReport({ projName, projLocation, workType: calc.workLabel, dimensionsJson: JSON.stringify(calc.extraDims), netQty: calc.netQty, wastagePercent: calc.wastagePercent, totalQtyWithWastage: calc.totalQtyWithWastage, unit: calc.unit, allocatedBudget, estimatedCost: calc.estimatedCost, breakdown: calc.breakdown });
}

function renderCalculationReport(data) {
  const isOverrun = data.allocatedBudget > 0 && data.estimatedCost > data.allocatedBudget;
  latestCalculatedEstimate = {
    UserID: currentUser?.UserID || null,
    ProjectName: data.projName,
    Location: data.projLocation,
    WorkType: data.workType,
    DimensionsJSON: data.dimensionsJson,
    NetQuantity: Number(data.netQty.toFixed(2)),
    WastagePercent: data.wastagePercent,
    TotalQuantityWithWastage: Number(data.totalQtyWithWastage.toFixed(2)),
    Unit: data.unit,
    AllocatedBudget: data.allocatedBudget,
    EstimatedCost: data.estimatedCost,
    ActualExpense: 0,
    ProgressPercent: 0,
    Status: 'Planned',
    MaterialBreakdownJSON: JSON.stringify(data.breakdown)
  };
  document.getElementById('saveProjectBtn').disabled = false;
  const panel = document.getElementById('estimationResultPanel');
  panel.innerHTML = `
    <div class="row g-2 mb-3">
      <div class="col-4"><div class="cmp-stat-box"><div class="small text-muted">Net Qty</div><div class="fw-bold">${data.netQty.toFixed(2)} ${data.unit}</div></div></div>
      <div class="col-4"><div class="cmp-stat-box"><div class="small text-muted">Wastage</div><div class="fw-bold text-orange">+${data.wastagePercent}%</div></div></div>
      <div class="col-4"><div class="cmp-stat-box"><div class="small text-muted">Order Qty</div><div class="fw-bold">${data.totalQtyWithWastage.toFixed(2)} ${data.unit}</div></div></div>
    </div>
    <table class="table table-sm table-bordered mb-3">
      <thead class="table-dark"><tr><th>Material</th><th>Qty</th><th>Rate</th><th>Subtotal</th></tr></thead>
      <tbody>${data.breakdown.map((b) => `<tr><td>${b.material}</td><td>${b.quantity} ${b.unit}</td><td>Rs. ${Number(b.rate).toLocaleString()}</td><td class="fw-bold">Rs. ${Number(b.cost).toLocaleString()}</td></tr>`).join('')}</tbody>
      <tfoot><tr><th colspan="3" class="text-end">Total Cost:</th><th class="text-orange">PKR ${data.estimatedCost.toLocaleString()}</th></tr></tfoot>
    </table>
    <div class="${isOverrun ? 'cmp-overrun-danger' : 'cmp-overrun-safe'} fw-bold small">
      ${isOverrun ? `Overrun by PKR ${(data.estimatedCost - data.allocatedBudget).toLocaleString()}` : 'Within Allocated Budget'}
    </div>
  `;
  replayAnimation(panel, 'cmp-panel-reveal');
}

function setupRatesListeners() {
  document.getElementById('triggerScrapeBtn').addEventListener('click', triggerLiveScrape);
  document.querySelectorAll('#rateCategoryFilters button').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#rateCategoryFilters button').forEach((b) => { b.classList.remove('btn-dark-blue', 'active'); b.classList.add('btn-outline-secondary'); });
      btn.classList.remove('btn-outline-secondary'); btn.classList.add('btn-dark-blue', 'active');
      activeRateFilter = btn.getAttribute('data-cat');
      renderRatesUI();
    });
  });
}

async function fetchRatesFromDB() {
  try {
    const res = await fetch(`${API_BASE}/rates`);
    const data = await res.json();
    if (res.ok && Array.isArray(data)) { liveRates = data; updateActiveCalculatorRatesStrip(); renderRatesUI(); }
  } catch (_) {}
}

async function triggerLiveScrape() {
  const statusEl = document.getElementById('scrapeStatusText');
  if (statusEl) statusEl.textContent = 'Scraping live rates...';
  try {
    const res = await fetch(`${API_BASE}/rates/scrape`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Scrape failed');
    liveRates = data.rates || [];
    updateActiveCalculatorRatesStrip();
    renderRatesUI();
    if (latestCalculatedEstimate) runCivilCalculation();
    if (statusEl) statusEl.textContent = `Updated (${liveRates.length} rates)`;
  } catch (err) {
    showAlert(err.message, 'danger');
  }
}

function renderRatesUI() {
  const tbody = document.getElementById('ratesTableBody');
  const lowestCards = document.getElementById('lowestSupplierCards');
  const cats = ['Cement', 'Steel', 'Bricks', 'Sand', 'Crush'];

  lowestCards.innerHTML = cats.map((cat) => {
    const lowest = getLowestRateForCategory(cat);
    return `
      <div class="col-md-4 col-lg">
        <div class="card cmp-card h-100 cmp-panel-reveal">
          <img src="${MATERIAL_IMAGES[cat]}" alt="${cat}" style="height: 85px; width: 100%; object-fit: cover;" />
          <div class="card-body p-2">
            <span class="badge bg-dark mb-1">${cat}</span>
            ${lowest ? `
              <div class="fw-bold text-orange">PKR ${Number(lowest.RatePKR).toLocaleString()}</div>
              <div class="small fw-semibold text-truncate">${lowest.BrandOrSupplier}</div>
              <button class="btn btn-sm btn-dark-blue w-100 mt-2 py-1" onclick="useRateInCalculator(${lowest.RateID})">Use Rate</button>
            ` : `<div class="small text-muted">No rate</div>`}
          </div>
        </div>
      </div>
    `;
  }).join('');

  const rows = activeRateFilter === 'ALL' ? liveRates : liveRates.filter((r) => r.MaterialCategory.toLowerCase() === activeRateFilter.toLowerCase());
  if (!rows.length) { tbody.innerHTML = '<tr><td colspan="7" class="text-center py-3 text-muted">No rates found.</td></tr>'; return; }
  tbody.innerHTML = rows.map((r) => `
    <tr>
      <td><span class="badge bg-secondary">${r.MaterialCategory}</span></td>
      <td class="fw-semibold">${r.BrandOrSupplier}</td>
      <td>${r.Unit}</td>
      <td class="fw-bold">PKR ${Number(r.RatePKR).toLocaleString()}</td>
      <td><span class="badge cmp-lowest-badge">Market Rate</span></td>
      <td class="small">${r.SourceURL || 'DB'}</td>
      <td><button class="btn btn-sm btn-orange" onclick="useRateInCalculator(${r.RateID})">Apply</button></td>
    </tr>
  `).join('');
}

function setupProjectsListeners() {
  document.getElementById('refreshProjectsBtn').addEventListener('click', loadProjects);
  document.getElementById('editProjectForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('editProjId').value;
    try {
      const res = await fetch(`${API_BASE}/projects/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          UserID: currentUser?.UserID,
          ProjectName: document.getElementById('editProjName').value,
          Location: document.getElementById('editProjLocation').value,
          AllocatedBudget: Number(document.getElementById('editProjBudget').value),
          EstimatedCost: Number(document.getElementById('editProjEstCost').value),
          ProgressPercent: Number(document.getElementById('editProjProgress').value),
          Status: document.getElementById('editProjStatus').value
        })
      });
      if (!res.ok) throw new Error('Update failed');
      bootstrap.Modal.getInstance(document.getElementById('editProjectModal')).hide();
      await loadProjects();
    } catch (err) { showAlert(err.message, 'danger'); }
  });

  document.getElementById('addExpenseForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pid = document.getElementById('expModalProjectId').value;
    try {
      const res = await fetch(`${API_BASE}/projects/${pid}/expenses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ExpenseTitle: document.getElementById('expTitle').value,
          Category: document.getElementById('expCategory').value,
          AmountPKR: Number(document.getElementById('expAmount').value)
        })
      });
      if (!res.ok) throw new Error('Expense failed');
      document.getElementById('expTitle').value = '';
      document.getElementById('expAmount').value = '';
      await openExpenseModal(pid);
      await loadProjects();
    } catch (err) { showAlert(err.message, 'danger'); }
  });
}

async function loadProjects() {
  if (!currentUser || isGuestMode) return;
  const container = document.getElementById('projectsListContainer');
  try {
    const res = await fetch(`${API_BASE}/projects?userId=${currentUser.UserID}`);
    const projects = await res.json();
    if (!Array.isArray(projects) || !projects.length) {
      container.innerHTML = '<div class="col-12 text-center py-4 text-muted">No saved projects yet.</div>';
      return;
    }
    container.innerHTML = projects.map((p) => `
      <div class="col-lg-6">
        <div class="card cmp-card h-100 cmp-panel-reveal">
          <div class="card-header cmp-card-header d-flex justify-content-between">
            <span class="fw-bold">${p.ProjectName}</span>
            <span class="badge bg-warning text-dark">${p.Status}</span>
          </div>
          <div class="card-body">
            <div class="small text-muted mb-2">${p.WorkType} &bull; ${p.Location || 'Site'}</div>
            <div class="row g-2 mb-3 text-center small">
              <div class="col-4"><div class="cmp-stat-box">Order: <strong>${p.TotalQuantityWithWastage}</strong></div></div>
              <div class="col-4"><div class="cmp-stat-box">Est: <strong>Rs. ${Number(p.EstimatedCost).toLocaleString()}</strong></div></div>
              <div class="col-4"><div class="cmp-stat-box">Spent: <strong>Rs. ${Number(p.ActualExpense || 0).toLocaleString()}</strong></div></div>
            </div>
            <div class="progress mb-3"><div class="progress-bar progress-bar-orange" style="width:${p.ProgressPercent}%"></div></div>
            <div class="d-flex flex-wrap gap-2">
              <a href="${API_BASE}/projects/${p.ProjectID}/pdf?userId=${currentUser.UserID}" target="_blank" class="btn btn-sm btn-dark-blue">PDF</a>
              <button class="btn btn-sm btn-outline-primary" onclick="openExpenseModal(${p.ProjectID})">Expenses</button>
              <button class="btn btn-sm btn-outline-secondary" onclick='openEditModal(${JSON.stringify(p).replace(/'/g, "&#39;")})'>Edit</button>
              <button class="btn btn-sm btn-outline-danger ms-auto" onclick="deleteProject(${p.ProjectID})">Delete</button>
            </div>
          </div>
        </div>
      </div>
    `).join('');
  } catch (err) { container.innerHTML = `<div class="col-12 text-danger">${err.message}</div>`; }
}

window.openEditModal = function (p) {
  document.getElementById('editProjId').value = p.ProjectID;
  document.getElementById('editProjName').value = p.ProjectName;
  document.getElementById('editProjLocation').value = p.Location || '';
  document.getElementById('editProjBudget').value = p.AllocatedBudget;
  document.getElementById('editProjEstCost').value = p.EstimatedCost;
  document.getElementById('editProjProgress').value = p.ProgressPercent;
  document.getElementById('editProjStatus').value = p.Status;
  new bootstrap.Modal(document.getElementById('editProjectModal')).show();
};

window.openExpenseModal = async function (pid) {
  document.getElementById('expModalProjectId').value = pid;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('expenseTrackerModal')).show();
  const res = await fetch(`${API_BASE}/projects/${pid}/expenses`);
  const logs = await res.json();
  document.getElementById('expenseLogsTableBody').innerHTML = (logs || []).map((l) => `
    <tr><td>${new Date(l.ExpenseDate).toLocaleDateString()}</td><td>${l.ExpenseTitle}</td><td>${l.Category}</td><td>PKR ${Number(l.AmountPKR).toLocaleString()}</td></tr>
  `).join('');
};

window.deleteProject = async function (pid) {
  await fetch(`${API_BASE}/projects/${pid}?userId=${currentUser.UserID}`, { method: 'DELETE' });
  await loadProjects();
};

function setupAdminListeners() {
  document.getElementById('adminAddRateForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await fetch(`${API_BASE}/rates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        MaterialCategory: document.getElementById('adminRateCat').value,
        BrandOrSupplier: document.getElementById('adminRateBrand').value,
        Unit: document.getElementById('adminRateUnit').value,
        RatePKR: Number(document.getElementById('adminRatePrice').value)
      })
    });
    document.getElementById('adminRateBrand').value = '';
    document.getElementById('adminRateUnit').value = '';
    document.getElementById('adminRatePrice').value = '';
    await fetchRatesFromDB();
    await loadAdminOverview();
  });
}

async function loadAdminOverview() {
  if (!currentUser || (currentUser.Role || '').toLowerCase() !== 'admin') return;
  try {
    const res = await fetch(`${API_BASE}/admin/overview?userId=${currentUser.UserID}`);
    const data = await res.json();
    if (!res.ok) return;
    document.getElementById('adminKpiRow').innerHTML = `
      <div class="col-md-4"><div class="card cmp-card p-3 cmp-panel-reveal"><div class="small text-muted">Users</div><div class="fs-3 fw-bold">${(data.users || []).length}</div></div></div>
      <div class="col-md-4"><div class="card cmp-card p-3 cmp-panel-reveal"><div class="small text-muted">Projects</div><div class="fs-3 fw-bold text-orange">${(data.projects || []).length}</div></div></div>
      <div class="col-md-4"><div class="card cmp-card p-3 cmp-panel-reveal"><div class="small text-muted">Rates</div><div class="fs-3 fw-bold">${(data.rates || []).length}</div></div></div>
    `;
    document.getElementById('adminAllProjectsTable').innerHTML = (data.projects || []).map((p) => `
      <tr><td>${p.OwnerName}</td><td>${p.ProjectName}</td><td>${p.WorkType}</td><td>Rs. ${Number(p.EstimatedCost).toLocaleString()}</td><td>Rs. ${Number(p.ActualExpense || 0).toLocaleString()}</td><td>${p.ProgressPercent}%</td><td>${p.Status}</td><td><a href="${API_BASE}/projects/${p.ProjectID}/pdf?userId=${currentUser.UserID}" target="_blank" class="btn btn-sm btn-outline-dark">PDF</a></td></tr>
    `).join('');
    document.getElementById('adminUsersTable').innerHTML = (data.users || []).map((u) => `<tr><td>${u.FullName}</td><td>${u.Email}</td><td>${u.Role}</td></tr>`).join('');
    document.getElementById('adminRatesTable').innerHTML = (data.rates || []).map((r) => `<tr><td>${r.MaterialCategory}</td><td>${r.BrandOrSupplier}</td><td>${r.Unit}</td><td>${r.RatePKR}</td><td><button class="btn btn-sm btn-danger" onclick="adminDeleteRate(${r.RateID})">X</button></td></tr>`).join('');
  } catch (_) {}
}

window.adminDeleteRate = async function (rateId) {
  await fetch(`${API_BASE}/rates/${rateId}`, { method: 'DELETE' });
  await fetchRatesFromDB();
  await loadAdminOverview();
};