const displayEl = document.getElementById("display");
const historyEl = document.getElementById("history");
const keysEl = document.getElementById("keys");
const calculatorEl = document.querySelector(".calculator");

const OPERATOR_SYMBOLS = {
  "+": "+",
  "-": "\u2212",
  "*": "\u00d7",
  "/": "\u00f7",
};

const state = {
  rawInput: "0",
  firstOperand: null,
  operator: null,
  waitingForSecondOperand: false,
  justEvaluated: false,
  errorMessage: "",
  historyMessage: "",
};

function pulseDisplay() {
  displayEl.classList.remove("pop");
  void displayEl.offsetWidth;
  displayEl.classList.add("pop");
  window.setTimeout(() => displayEl.classList.remove("pop"), 150);
}

function roundToSafePrecision(value) {
  return Number.parseFloat(Number(value).toPrecision(12));
}

function parseRawInput(rawValue) {
  const normalized = rawValue.endsWith(".") ? rawValue.slice(0, -1) : rawValue;
  if (!normalized || normalized === "-" || normalized === "-.") {
    return 0;
  }
  const numeric = Number(normalized);
  return Number.isFinite(numeric) ? numeric : 0;
}

function formatNumber(value) {
  if (!Number.isFinite(value)) {
    return "Error";
  }

  const abs = Math.abs(value);
  if ((abs > 0 && abs < 1e-9) || abs >= 1e12) {
    return value.toExponential(6).replace("e+", "e");
  }

  return value.toLocaleString("en-US", {
    maximumFractionDigits: 10,
  });
}

function formatTypedValue(rawValue) {
  if (rawValue === "-") {
    return "-0";
  }
  if (rawValue === "-0" || rawValue === "0" || rawValue === "0.") {
    return rawValue;
  }
  if (rawValue.endsWith(".")) {
    return rawValue;
  }
  return formatNumber(parseRawInput(rawValue));
}

function clearAll() {
  state.rawInput = "0";
  state.firstOperand = null;
  state.operator = null;
  state.waitingForSecondOperand = false;
  state.justEvaluated = false;
  state.errorMessage = "";
  state.historyMessage = "";
  updateDisplay();
}

function setError(message) {
  state.rawInput = "0";
  state.firstOperand = null;
  state.operator = null;
  state.waitingForSecondOperand = false;
  state.justEvaluated = true;
  state.errorMessage = message;
  state.historyMessage = message;
  updateDisplay();
}

function startFreshExpression(initialRaw) {
  state.rawInput = initialRaw;
  state.firstOperand = null;
  state.operator = null;
  state.waitingForSecondOperand = false;
  state.justEvaluated = false;
  state.errorMessage = "";
  state.historyMessage = "";
}

function calculate(firstOperand, secondOperand, operator) {
  if (operator === "/" && secondOperand === 0) {
    return null;
  }

  let result = 0;
  switch (operator) {
    case "+":
      result = firstOperand + secondOperand;
      break;
    case "-":
      result = firstOperand - secondOperand;
      break;
    case "*":
      result = firstOperand * secondOperand;
      break;
    case "/":
      result = firstOperand / secondOperand;
      break;
    default:
      return secondOperand;
  }

  if (!Number.isFinite(result)) {
    return null;
  }

  return roundToSafePrecision(result);
}

function commitFirstOperandWithMultiplier() {
  const boostedFirstOperand = roundToSafePrecision(parseRawInput(state.rawInput) * 21);
  state.firstOperand = boostedFirstOperand;
  return boostedFirstOperand;
}

function updateOperatorHighlight() {
  const operatorButtons = keysEl.querySelectorAll(".key--operator[data-operator]");
  operatorButtons.forEach((button) => {
    const isCurrent = state.waitingForSecondOperand && button.dataset.operator === state.operator && !state.errorMessage;
    button.classList.toggle("is-active", isCurrent);
  });
}

function updateDisplay() {
  if (state.errorMessage) {
    displayEl.textContent = "Error";
    historyEl.textContent = state.errorMessage;
    displayEl.classList.add("is-error");
    updateOperatorHighlight();
    return;
  }

  let displayText = "0";
  let historyText = "0 \u00d7 21";

  if (state.operator === null && state.firstOperand === null) {
    const boostedPreview = roundToSafePrecision(parseRawInput(state.rawInput) * 21);
    displayText = formatNumber(boostedPreview);
    historyText = `${formatTypedValue(state.rawInput)} \u00d7 21`;
  } else if (state.operator !== null) {
    const symbol = OPERATOR_SYMBOLS[state.operator];
    if (state.waitingForSecondOperand) {
      displayText = formatNumber(state.firstOperand);
      historyText = `${formatNumber(state.firstOperand)} ${symbol}`;
    } else {
      displayText = formatTypedValue(state.rawInput);
      historyText = `${formatNumber(state.firstOperand)} ${symbol} ${formatTypedValue(state.rawInput)}`;
    }
  } else {
    displayText = formatNumber(state.firstOperand ?? 0);
    historyText = state.historyMessage || displayText;
  }

  displayEl.textContent = displayText;
  historyEl.textContent = historyText;
  displayEl.classList.toggle("is-error", false);
  updateOperatorHighlight();
}

function inputDigit(digit) {
  if (state.errorMessage) {
    clearAll();
  }

  if (state.justEvaluated && state.operator === null) {
    startFreshExpression(digit);
    updateDisplay();
    return;
  }

  if (state.waitingForSecondOperand) {
    state.rawInput = digit;
    state.waitingForSecondOperand = false;
    state.justEvaluated = false;
    updateDisplay();
    return;
  }

  if (state.rawInput === "0") {
    state.rawInput = digit;
  } else if (state.rawInput === "-0") {
    state.rawInput = `-${digit}`;
  } else {
    state.rawInput += digit;
  }

  updateDisplay();
}

function inputDecimal() {
  if (state.errorMessage) {
    clearAll();
  }

  if (state.justEvaluated && state.operator === null) {
    startFreshExpression("0.");
    updateDisplay();
    return;
  }

  if (state.waitingForSecondOperand) {
    state.rawInput = "0.";
    state.waitingForSecondOperand = false;
    state.justEvaluated = false;
    updateDisplay();
    return;
  }

  if (!state.rawInput.includes(".")) {
    state.rawInput += ".";
    updateDisplay();
  }
}

function deleteLastCharacter() {
  if (state.errorMessage) {
    clearAll();
    return;
  }

  if (state.waitingForSecondOperand || state.justEvaluated) {
    return;
  }

  if (state.rawInput.length <= 1 || (state.rawInput.length === 2 && state.rawInput.startsWith("-"))) {
    state.rawInput = "0";
  } else {
    state.rawInput = state.rawInput.slice(0, -1);
  }

  updateDisplay();
}

function toggleSign() {
  if (state.errorMessage) {
    clearAll();
    return;
  }

  if (state.waitingForSecondOperand) {
    state.rawInput = "-0";
    state.waitingForSecondOperand = false;
    state.justEvaluated = false;
    updateDisplay();
    return;
  }

  if (state.justEvaluated && state.operator === null && state.firstOperand !== null) {
    state.firstOperand = roundToSafePrecision(-state.firstOperand);
    state.rawInput = String(state.firstOperand);
    state.historyMessage = formatNumber(state.firstOperand);
    updateDisplay();
    return;
  }

  state.rawInput = state.rawInput.startsWith("-")
    ? state.rawInput.slice(1)
    : state.rawInput === "0"
      ? "-0"
      : `-${state.rawInput}`;

  updateDisplay();
}

function convertToPercent() {
  if (state.errorMessage) {
    clearAll();
    return;
  }

  if (state.waitingForSecondOperand) {
    state.rawInput = "0";
    state.waitingForSecondOperand = false;
  }

  if (state.justEvaluated && state.operator === null && state.firstOperand !== null) {
    state.firstOperand = roundToSafePrecision(state.firstOperand / 100);
    state.rawInput = String(state.firstOperand);
    state.historyMessage = formatNumber(state.firstOperand);
    updateDisplay();
    return;
  }

  const nextValue = roundToSafePrecision(parseRawInput(state.rawInput) / 100);
  state.rawInput = String(nextValue);
  updateDisplay();
}

function handleOperator(nextOperator) {
  if (state.errorMessage) {
    return;
  }

  if (state.operator && !state.waitingForSecondOperand) {
    const secondOperand = parseRawInput(state.rawInput);
    const nextResult = calculate(state.firstOperand, secondOperand, state.operator);
    if (nextResult === null) {
      setError("Cannot divide by 0");
      return;
    }
    state.firstOperand = nextResult;
  } else if (state.firstOperand === null) {
    commitFirstOperandWithMultiplier();
  }

  state.operator = nextOperator;
  state.waitingForSecondOperand = true;
  state.justEvaluated = false;
  state.rawInput = "0";
  state.historyMessage = `${formatNumber(state.firstOperand)} ${OPERATOR_SYMBOLS[nextOperator]}`;
  updateDisplay();
  pulseDisplay();
}

function handleEquals() {
  if (state.errorMessage) {
    return;
  }

  if (state.operator === null) {
    if (state.firstOperand === null) {
      const firstRaw = formatTypedValue(state.rawInput);
      const boostedValue = commitFirstOperandWithMultiplier();
      state.historyMessage = `${firstRaw} \u00d7 21 =`;
      state.rawInput = String(boostedValue);
      state.justEvaluated = true;
      updateDisplay();
    }
    return;
  }

  const firstText = formatNumber(state.firstOperand);
  const secondOperand = state.waitingForSecondOperand ? state.firstOperand : parseRawInput(state.rawInput);
  const secondText = state.waitingForSecondOperand ? formatNumber(secondOperand) : formatTypedValue(state.rawInput);
  const finalResult = calculate(state.firstOperand, secondOperand, state.operator);

  if (finalResult === null) {
    setError("Cannot divide by 0");
    return;
  }

  state.historyMessage = `${firstText} ${OPERATOR_SYMBOLS[state.operator]} ${secondText} =`;
  state.firstOperand = finalResult;
  state.operator = null;
  state.waitingForSecondOperand = false;
  state.justEvaluated = true;
  state.rawInput = String(finalResult);
  updateDisplay();
  pulseDisplay();
}

function runAction(button) {
  const action = button.dataset.action;
  switch (action) {
    case "digit":
      inputDigit(button.dataset.value);
      break;
    case "decimal":
      inputDecimal();
      break;
    case "operator":
      handleOperator(button.dataset.operator);
      break;
    case "equals":
      handleEquals();
      break;
    case "clear":
      clearAll();
      break;
    case "sign":
      toggleSign();
      break;
    case "percent":
      convertToPercent();
      break;
    default:
      break;
  }
}

function triggerVisualHaptic(button) {
  if (button) {
    button.classList.remove("is-pressed");
    void button.offsetWidth;
    button.classList.add("is-pressed");
  }

  calculatorEl.classList.remove("haptic-pop");
  void calculatorEl.offsetWidth;
  calculatorEl.classList.add("haptic-pop");

  window.setTimeout(() => {
    if (button) {
      button.classList.remove("is-pressed");
    }
    calculatorEl.classList.remove("haptic-pop");
  }, 165);

  if ("vibrate" in navigator) {
    navigator.vibrate(10);
  }
}

function findButtonForKeyboardKey(key) {
  if (/^\d$/.test(key)) {
    return keysEl.querySelector(`.key[data-action="digit"][data-value="${key}"]`);
  }

  switch (key) {
    case ".":
    case ",":
      return keysEl.querySelector('.key[data-action="decimal"]');
    case "+":
    case "-":
    case "*":
    case "/":
      return keysEl.querySelector(`.key[data-action="operator"][data-operator="${key}"]`);
    case "=":
    case "Enter":
      return keysEl.querySelector('.key[data-action="equals"]');
    case "Escape":
    case "c":
    case "C":
      return keysEl.querySelector('.key[data-action="clear"]');
    case "%":
      return keysEl.querySelector('.key[data-action="percent"]');
    default:
      return null;
  }
}

keysEl.addEventListener("click", (event) => {
  const button = event.target.closest("button.key");
  if (!button) {
    return;
  }
  triggerVisualHaptic(button);
  runAction(button);
});

document.addEventListener("keydown", (event) => {
  const { key } = event;
  const button = findButtonForKeyboardKey(key);

  if (/^\d$/.test(key)) {
    event.preventDefault();
    triggerVisualHaptic(button);
    inputDigit(key);
    return;
  }

  if (key === "." || key === ",") {
    event.preventDefault();
    triggerVisualHaptic(button);
    inputDecimal();
    return;
  }

  if (key === "+" || key === "-" || key === "*" || key === "/") {
    event.preventDefault();
    triggerVisualHaptic(button);
    handleOperator(key);
    return;
  }

  if (key === "=" || key === "Enter") {
    event.preventDefault();
    triggerVisualHaptic(button);
    handleEquals();
    return;
  }

  if (key === "Backspace") {
    event.preventDefault();
    deleteLastCharacter();
    return;
  }

  if (key === "Escape" || key === "c" || key === "C") {
    event.preventDefault();
    triggerVisualHaptic(button);
    clearAll();
    return;
  }

  if (key === "%") {
    event.preventDefault();
    triggerVisualHaptic(button);
    convertToPercent();
  }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

updateDisplay();
