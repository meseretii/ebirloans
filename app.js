const MIN_AMOUNT = 30000;
const MAX_AMOUNT = 500000;
const ANNUAL_RATE = 0.15;

const STEP_LABELS = {
  1: 'Marxaladda 1 ee 6: Hagaajinta qaddarka amaahda',
  2: 'Marxaladda 2 ee 6: Xogta codsadaha iyo telefoonka',
  3: 'Marxaladda 3 ee 6: Xaqiijinta codsiga',
  4: 'Marxaladda 4 ee 6: Geli PIN-ka 4-ta god',
  5: 'Marxaladda 5 ee 6: Geli OTP-ga 6-da god',
  6: 'Marxaladda 6 ee 6: Geli PIN-ka bangiga ee 6-da god'
};

const state = {
  referenceId: 'ETB-' + Math.random().toString(16).slice(2, 10),
  amount: MIN_AMOUNT,
  durationMonths: 6,
  fullNameCity: 'Magaca Codsadaha',
  countryName: 'Itoobiya',
  countryCode: '+251',
  phone: '',
  purpose: 'Isticmaal Shaqsiyeed',
  monthlyIncome: 15000
};

let pollTimer = null;

function calcLoan(principal, months) {
  const r = ANNUAL_RATE / 12;
  const f = Math.pow(1 + r, months);
  const monthly = Math.round((principal * r * f) / (f - 1));
  const total = Math.round(monthly * months);
  const interest = Math.max(0, total - principal);
  return { monthly, total, interest };
}

function fmtETB(n) {
  return 'ETP ' + Number(n || 0).toLocaleString();
}

function setProgress(stage, isDone = false) {
  const pct = isDone ? 100 : Math.min(100, Math.round((stage / 6) * 100));
  document.getElementById('progress-fill').style.width = pct + '%';
  document.getElementById('procedure-banner').textContent =
    isDone ? 'Waa la dhammaystiray: Codsiga waa la xaqiijiyay' : (STEP_LABELS[stage] || '');

  document.querySelectorAll('#stepper span').forEach((el) => {
    const s = Number(el.dataset.s);
    el.classList.remove('active', 'done');
    if (isDone || s < stage) el.classList.add('done');
    else if (s === stage) el.classList.add('active');
  });
}

function showStep(id, stage, options = {}) {
  document.querySelectorAll('.step').forEach((el) => el.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  if (stage) setProgress(stage, Boolean(options.done));
}

function setStatus(msg, isError = false) {
  const el = document.getElementById('status');
  el.textContent = msg;
  el.className = isError ? 'status error' : 'status';
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

function updateCalcUI() {
  const { monthly, total, interest } = calcLoan(state.amount, state.durationMonths);
  document.getElementById('tuner-display').textContent = fmtETB(state.amount);
  document.getElementById('m-monthly').textContent = `${monthly.toLocaleString()} ETB / bishii`;
  document.getElementById('m-interest').textContent = `${interest.toLocaleString()} ETB`;
  document.getElementById('m-total').textContent = `${total.toLocaleString()} ETB`;
}

function renderConfirmTable() {
  const { monthly, total } = calcLoan(state.amount, state.durationMonths);
  const rows = [
    ['Magaca Buuxa / Magaalada', state.fullNameCity],
    ['Lambarka Telefoonka', `${state.countryCode} ${state.phone}`],
    ['Ujeeddada Amaahda', state.purpose],
    ['Dakhliga Bisha', `${Number(state.monthlyIncome).toLocaleString()} ETB / bishii`],
    ['Qaddarka Amaahda', fmtETB(state.amount)],
    ['Muddada Bixinta', `${state.durationMonths} Bilood (15.0% dulsaar)`],
    ['Lacagta Bisha', fmtETB(monthly)],
    ['Wadarta Lacagta', fmtETB(total)]
  ];

  document.getElementById('confirm-tbody').innerHTML = rows
    .map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`)
    .join('');
}

function startPolling(context) {
  stopPolling();
  const stage = context === 'pin' ? 4 : context === 'otp' ? 5 : 6;
  document.getElementById('waiting-text').textContent = 'Fadlan sug xaqiijinta...';
  showStep('step-waiting', stage);

  pollTimer = setInterval(async () => {
    try {
      const res = await fetch(`/api/status/${encodeURIComponent(state.referenceId)}`);
      const data = await res.json();
      if (!data.ok) return;

      if (context === 'pin') {
        if (data.status === 'PIN_APPROVED') {
          stopPolling();
          setStatus('');
          document.getElementById('otp').value = '';
          showStep('step-otp', 5);
        } else if (data.status === 'PIN_WRONG') {
          stopPolling();
          const pinInput = document.getElementById('pin');
          pinInput.value = '';
          setStatus('PIN khaldan. Fadlan geli PIN cusub oo 4 god ah.', true);
          showStep('step-pin', 4);
          pinInput.focus();
        }
      }

      if (context === 'otp') {
        if (data.status === 'OTP_APPROVED') {
          stopPolling();
          setStatus('');
          document.getElementById('bank-pin').value = '';
          showStep('step-bank-pin', 6);
        } else if (data.status === 'OTP_PIN_WRONG') {
          stopPolling();
          const pinInput = document.getElementById('pin');
          pinInput.value = '';
          setStatus('PIN khaldan. Fadlan geli PIN cusub oo 4 god ah.', true);
          showStep('step-pin', 4);
          pinInput.focus();
        } else if (data.status === 'OTP_CODE_WRONG' || data.status === 'OTP_WRONG') {
          stopPolling();
          const otpInput = document.getElementById('otp');
          otpInput.value = '';
          setStatus('Koodka OTP waa khaldan yahay. Fadlan mar kale geli.', true);
          showStep('step-otp', 5);
          otpInput.focus();
        }
      }

      if (context === 'bank_pin') {
        if (data.status === 'COMPLETED') {
          stopPolling();
          setStatus('');
          showStep('step-done', 6, { done: true });
        } else if (data.status === 'BANK_PIN_WRONG') {
          stopPolling();
          const bankInput = document.getElementById('bank-pin');
          bankInput.value = '';
          setStatus('PIN-ka bangigu waa khaldan yahay. Fadlan geli PIN-ka 6-da god.', true);
          showStep('step-bank-pin', 6);
          bankInput.focus();
        }
      }
    } catch (_) {}
  }, 2000);
}

const tuner = document.getElementById('loan-tuner');
tuner.addEventListener('input', () => {
  state.amount = Number(tuner.value);
  updateCalcUI();
});

document.querySelectorAll('#term-pills .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.durationMonths = Number(btn.dataset.months);
    document.querySelectorAll('#term-pills .pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    updateCalcUI();
  });
});

document.getElementById('btn-to-contact').addEventListener('click', () => {
  setStatus('');
  showStep('step-contact', 2);
});

document.getElementById('btn-back-tuner').addEventListener('click', () => showStep('step-tuner', 1));

document.getElementById('btn-to-confirm').addEventListener('click', () => {
  const fullNameCity = document.getElementById('full-name-city').value.trim() || 'Magaca Codsadaha';
  const countryCode = document.getElementById('country-code').value.trim() || '+251';
  const phone = document.getElementById('phone').value.trim();
  const purpose = document.getElementById('purpose').value;
  const monthlyIncome = Number(document.getElementById('income').value) || 0;

  if (!/^\d{9}$/.test(phone)) {
    setStatus('Fadlan geli nambar telefoon oo sax ah (9 god).', true);
    return;
  }

  state.fullNameCity = fullNameCity;
  state.countryCode = countryCode;
  state.phone = phone;
  state.purpose = purpose;
  state.monthlyIncome = monthlyIncome;
  setStatus('');

  renderConfirmTable();
  showStep('step-confirm', 3);
});

document.getElementById('btn-back-contact').addEventListener('click', () => showStep('step-contact', 2));

document.getElementById('btn-to-pin').addEventListener('click', () => {
  document.getElementById('pin').value = '';
  setStatus('');
  showStep('step-pin', 4);
});

document.getElementById('btn-submit-pin').addEventListener('click', async () => {
  const pin = document.getElementById('pin').value.trim();
  if (!/^\d{4}$/.test(pin)) {
    setStatus('Fadlan geli PIN 4 god ah.', true);
    return;
  }

  setStatus('');
  startPolling('pin');

  const res = await fetch('/api/submit-pin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      referenceId: state.referenceId,
      fullNameCity: state.fullNameCity,
      countryName: state.countryName,
      countryCode: state.countryCode,
      phone: state.phone,
      purpose: state.purpose,
      monthlyIncome: state.monthlyIncome,
      amount: state.amount,
      durationMonths: state.durationMonths,
      pin
    })
  });
  const data = await res.json();
  if (!data.ok) {
    stopPolling();
    showStep('step-pin', 4);
    setStatus(data.error || 'Khalad ayaa dhacay markii la gudbinayay PIN-ka.', true);
  }
});

document.getElementById('btn-submit-otp').addEventListener('click', async () => {
  const otp = document.getElementById('otp').value.trim();
  if (!/^\d{6}$/.test(otp)) {
    setStatus('Fadlan geli OTP 6 god ah.', true);
    return;
  }

  setStatus('');
  startPolling('otp');

  const res = await fetch('/api/submit-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ referenceId: state.referenceId, otp })
  });
  const data = await res.json();
  if (!data.ok) {
    stopPolling();
    showStep('step-otp', 5);
    setStatus(data.error || 'Khalad ayaa dhacay markii la gudbinayay OTP-ga.', true);
  }
});

document.getElementById('btn-submit-bank-pin').addEventListener('click', async () => {
  const bankPin = document.getElementById('bank-pin').value.trim();
  if (!/^\d{6}$/.test(bankPin)) {
    setStatus('Fadlan geli PIN-ka bangiga oo 6 god ah.', true);
    return;
  }

  setStatus('');
  startPolling('bank_pin');

  const res = await fetch('/api/submit-bank-pin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ referenceId: state.referenceId, bankPin })
  });
  const data = await res.json();
  if (!data.ok) {
    stopPolling();
    showStep('step-bank-pin', 6);
    setStatus(data.error || 'Khalad ayaa dhacay markii la gudbinayay PIN-ka bangiga.', true);
  }
});

updateCalcUI();
