const state = {
  step: 1,
  channel: "맛있는 친구들",
  scriptType: "가성비 폭격형",
  flow: "비싼 대장 → 저렴한 대체템",
  selectedHookIndex: 0,
  customHookTouched: false,
  generationNonce: 0,
  previews: [],
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

const fields = {
  baseProduct: $("#baseProduct"),
  productName: $("#productName"),
  price: $("#price"),
  feature: $("#feature"),
  skepticLine: $("#skepticLine"),
  reviewText: $("#reviewText"),
  empathyLine: $("#empathyLine"),
  customHook: $("#customHook"),
};

function fieldValue(key, fallback = "") {
  const value = fields[key]?.value.trim();
  return value || fallback;
}

function setStep(nextStep) {
  state.step = nextStep;

  $$(".stage").forEach((stage) => {
    stage.classList.toggle("active", Number(stage.dataset.stage) === nextStep);
  });

  $$(".step").forEach((step) => {
    const stepNumber = Number(step.dataset.stepJump);
    step.classList.toggle("active", stepNumber === nextStep);
    step.classList.toggle("done", stepNumber < nextStep);
  });

  updateSummaries();

  if (nextStep === 3) {
    renderHookOptions();
  }

  if (nextStep === 4) {
    renderScript();
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateSummaries() {
  $("#baseSummary").textContent = fieldValue("baseProduct", "이구동성");
  $("#typeSummary").textContent = state.scriptType;
}

function selectButton(buttons, selectedButton) {
  buttons.forEach((button) => button.classList.toggle("selected", button === selectedButton));
}

function validateStep(nextStep) {
  if (nextStep === 2 && !fieldValue("baseProduct")) {
    showToast("시작 제품을 먼저 입력해 주세요");
    fields.baseProduct.focus();
    return false;
  }

  if (nextStep === 3 && !fieldValue("productName")) {
    showToast("제품명을 입력해 주세요");
    fields.productName.focus();
    return false;
  }

  return true;
}

function hooks() {
  const base = fieldValue("baseProduct", "이구동성");
  const product = fieldValue("productName", "미니 볼로네이즈");
  const price = fieldValue("price", "가격까지 착한");

  const hookMap = {
    "가성비 폭격형": [
      `${base} 좋아했던 사람들 지금 이거 난리났습니다`,
      `${base} 맛 찾던 사람들이 결국 ${product}로 갈아탄 이유`,
      `${price} ${product}, 솔직히 이 정도면 반칙 아닌가요?`,
    ],
    "브랜드 자폭형": [
      `${base} 브랜드가 스스로 만든 빈틈을 ${product}가 먹어버린 이유`,
      `브랜드값 빠진 ${base} 대체템이 나왔다고 난리난 제품`,
      `${base} 찾던 사람들이 ${product}에 반응한 진짜 이유`,
    ],
    "신제품 빈정형": [
      `신상인데 벌써 ${product} 리뷰가 갈리는 이유`,
      `${base} 생각나게 만든 신제품 ${product}, 이거 꽤 수상합니다`,
      `요즘 ${product}가 갑자기 뜨는 이유`,
    ],
    "상위호환형": [
      `${base}보다 낫다는 말 나오는 ${product}, 진짜일까?`,
      `${base} 대신 ${product} 사는 사람들이 늘어난 이유`,
      `가격은 낮췄는데 만족도는 올린 ${product}`,
    ],
    "허킹/복사형": [
      `${base} 느낌 그대로 가져온 제품이 나왔습니다`,
      `${base} 좋아하면 ${product} 그냥 지나치기 어렵습니다`,
      `이거 ${base} 복사템 아니냐는 말 나오는 이유`,
    ],
    "추억템 부활형": [
      `${base} 좋아했던 사람들 지금 이거 보면 못 참습니다`,
      `단종된 줄 알았던 ${base} 맛, ${product}에서 찾았다는 반응`,
      `추억의 ${base} 찾던 사람들이 ${product}를 사는 이유`,
    ],
  };

  return hookMap[state.scriptType] || hookMap["가성비 폭격형"];
}

function currentHook() {
  const options = hooks();
  if (state.customHookTouched) {
    return fieldValue("customHook", options[0]);
  }
  return options[state.selectedHookIndex] || options[0];
}

function renderHookOptions() {
  const hookList = $("#hookList");
  const options = hooks();
  if (state.selectedHookIndex >= options.length) state.selectedHookIndex = 0;

  if (fields.customHook && !state.customHookTouched) {
    fields.customHook.value = currentHook();
  }

  hookList.innerHTML = "";
  options.forEach((hook, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `hook-option${!state.customHookTouched && index === state.selectedHookIndex ? " selected" : ""}`;
    button.textContent = hook;
    button.addEventListener("click", () => {
      state.selectedHookIndex = index;
      state.customHookTouched = false;
      fields.customHook.value = hook;
      renderHookOptions();
    });
    hookList.appendChild(button);
  });
}

function detectHookAngle(hook) {
  const normalized = hook.replace(/\s+/g, "");

  if (/추억|부활|단종|옛날|그맛|좋아했던|못참/.test(normalized)) return "nostalgia";
  if (/갈아탄|대체|대신|바꾼|상위호환|낫다는/.test(normalized)) return "switch";
  if (/가격|원|가성비|싸|반칙|낮췄/.test(normalized)) return "price";
  if (/브랜드|공식|납품|브랜드값|스스로/.test(normalized)) return "brand";
  if (/난리|극찬|리뷰|뜨는|입소문|수상/.test(normalized)) return "buzz";

  const fallbackByType = {
    "가성비 폭격형": "price",
    "브랜드 자폭형": "brand",
    "신제품 빈정형": "buzz",
    "상위호환형": "switch",
    "허킹/복사형": "switch",
    "추억템 부활형": "nostalgia",
  };

  return fallbackByType[state.scriptType] || "buzz";
}

function angleCopy(angle, data) {
  const { base, product, price, feature, review } = data;
  const copies = {
    nostalgia: {
      label: "추억 회상형",
      opening: `${base}를 기억하는 사람들은 맛보다 먼저 그때 감성이 떠오르거든요.`,
      bridge: `그래서 이 대본은 "${base} 생각난다"로 멈추게 한 다음, ${product}가 어떤 부분에서 그 기억을 건드리는지 보여주는 흐름이 좋습니다.`,
      proof: `특히 ${feature} 포인트를 먼저 말하고, 리뷰에서는 ${review}라는 반응을 근거로 깔아주면 추억팔이처럼 보이지 않습니다.`,
      close: `${base}가 떠오르는 사람이라면 ${product}를 한 번 확인하게 만드는 마무리로 닫으면 됩니다.`,
    },
    switch: {
      label: "갈아탄 이유형",
      opening: `사람들이 ${base} 대신 ${product}를 보는 이유는 단순히 비슷해서가 아닙니다.`,
      bridge: `기준 제품에서 기대하는 포인트를 ${feature}로 잡아주고, 거기에 ${price}라는 구매 이유를 붙이면 갈아탄 이유가 생깁니다.`,
      proof: `리뷰에서도 ${review}라는 말이 반복되면 "아, 그래서 이걸 사는구나"가 자연스럽게 이어집니다.`,
      close: `${base} 찾던 사람에게 ${product}가 대체 선택지처럼 보이게 끝내는 게 핵심입니다.`,
    },
    price: {
      label: "가격 반전형",
      opening: `이 후킹은 가격에서 먼저 멈추게 만든 다음, 싼 제품이라는 의심을 풀어줘야 합니다.`,
      bridge: `${product}는 ${price} 정도라 진입 장벽을 낮추고, 바로 ${feature}를 붙여서 싸구려 느낌을 지워주는 구성이 맞습니다.`,
      proof: `여기에 ${review}라는 리뷰 근거를 넣으면 가격 후킹이 구매 명분으로 바뀝니다.`,
      close: `결론은 "${base} 느낌을 이 가격에?"라는 반응으로 닫아주면 좋습니다.`,
    },
    brand: {
      label: "브랜드 비교형",
      opening: `브랜드형 후킹은 ${base}의 인지도를 빌리되, ${product}가 왜 비교 대상이 되는지 바로 설명해야 합니다.`,
      bridge: `브랜드 이름만 던지면 광고처럼 보이니까, ${feature}처럼 실제로 비교 가능한 포인트를 먼저 세워야 합니다.`,
      proof: `그다음 리뷰에서 ${review}라는 반응을 붙이면 "브랜드 말고 이걸 보는 이유"가 만들어집니다.`,
      close: `${base}를 알고 있는 사람에게 ${product}를 발견하게 만드는 식으로 마무리합니다.`,
    },
    buzz: {
      label: "입소문 검증형",
      opening: `입소문형 후킹은 "왜 갑자기 뜨지?"라는 궁금증을 먼저 풀어줘야 합니다.`,
      bridge: `${product}가 반응을 얻은 이유를 ${feature}로 설명하고, ${price}라는 현실적인 구매 포인트를 뒤에 붙이면 됩니다.`,
      proof: `리뷰 근거는 ${review}처럼 구체적인 말 위주로 넣어야 과장처럼 보이지 않습니다.`,
      close: `마지막은 "괜히 난리난 게 아니었다"는 느낌으로 짧게 닫는 편이 좋습니다.`,
    },
  };

  return copies[angle] || copies.buzz;
}

function collectPayload() {
  const base = fieldValue("baseProduct", "이구동성");
  const product = fieldValue("productName", "미니 볼로네이즈");
  const price = fieldValue("price", "8,900원");
  const feature = fieldValue("feature", "고소하고 진한 맛");
  const skeptic = fieldValue("skepticLine", "근데 맛만 비슷한 거 아니야?");
  const review = fieldValue("reviewText", "리뷰에서 추억의 맛이 난다는 반응이 많았고, 간식으로 먹기 좋다는 말이 반복됨");
  const empathy = fieldValue("empathyLine", `${base} 예전에 좋아했던 사람들은 그 맛 다시 생각날 때 있잖아요.`);
  const hook = currentHook();
  const angle = detectHookAngle(hook);

  return {
    channel: state.channel,
    scriptType: state.scriptType,
    flow: state.flow,
    hook,
    detectedAngle: angle,
    baseProduct: base,
    productName: product,
    price,
    feature,
    skepticLine: skeptic,
    reviewText: review,
    empathyLine: empathy,
    imageCount: state.previews.length,
    variant: state.generationNonce,
  };
}

function localDraft(payload) {
  const {
    baseProduct: base,
    productName: product,
    price,
    feature,
    skepticLine: skeptic,
    reviewText: review,
    empathyLine: empathy,
    hook,
    detectedAngle: angle,
  } = payload;
  const cleanSkeptic = skeptic.replace(/^"|"$/g, "");

  const drafts = {
    nostalgia: `${hook}. ${empathy} 근데 최근 ${product}가 ${base} 생각난다는 반응으로 은근히 올라오고 있는데, 처음엔 그냥 비슷하게 생긴 과자인 줄 알았음. 하지만 문제는 리뷰였는데, 먹어본 사람들이 ${review}라고 하면서 옛날 그 맛 찾는 사람들 사이에서 말이 나오기 시작한 거. 물론 "${cleanSkeptic}"라고 할 수 있는데, 알고 보니 이 제품은 ${feature} 쪽에서 반응이 갈렸고 가격도 ${price} 정도라 부담 없이 찍먹하기 좋다고 함. 이후 ${base} 좋아하던 사람들은 어림도 없는지 이걸 대체템처럼 보기 시작했다는데, 그 맛 다시 생각나는 사람이라면 한 번쯤 확인해볼 만함.`,
    switch: `${hook}. ${empathy} 원래 ${base} 찾는 사람들은 비슷하다는 말만으로는 잘 안 움직이는데, 최근 ${product}가 대체템으로 언급되기 시작했음. 이유는 단순히 닮아서가 아니라 ${feature}라는 포인트가 있었기 때문인데, 여기에 가격도 ${price} 정도라 진입장벽이 낮았던 거. 근데 "${cleanSkeptic}"라고 생각할 수 있잖아. 알고 보니 리뷰에서도 ${review}라는 반응이 이어지면서, 그냥 따라 만든 제품이 아니라 ${base} 좋아하던 사람들이 갈아탈 만한 선택지로 보이기 시작했다고 함.`,
    price: `${hook}. ${empathy} 요즘 비슷한 제품 하나 사려고 해도 은근히 가격이 부담되는데, 최근 ${product}가 ${price} 정도로 나와서 반응이 갈리기 시작했음. 처음엔 너무 싸서 "${cleanSkeptic}"라는 말도 나왔는데, 알고 보니 ${feature} 포인트가 있었고 리뷰에서도 ${review}라는 반응이 붙은 거. 그래서 단순히 저렴한 제품이라기보다 ${base} 느낌 찾던 사람들이 가볍게 시도해볼 만한 대체템처럼 보이기 시작했다고 함.`,
    brand: `${hook}. ${empathy} 브랜드 이름만 들으면 당연히 ${base}가 먼저 떠오르는데, 최근 ${product}가 비교 대상으로 올라오면서 사람들이 좀 의아해했음. 근데 알고 보니 그냥 이름만 비슷한 게 아니라 ${feature}라는 포인트가 있었고, 가격도 ${price} 정도라 생각보다 접근이 쉬웠던 거. 물론 "${cleanSkeptic}"라고 할 수 있는데, 리뷰에서 ${review}라는 반응이 나오면서 브랜드 말고 이걸 보는 이유가 생겨버렸다고 함. 이후 ${base} 알던 사람들 사이에서 은근히 대체템으로 언급되기 시작했음.`,
    buzz: `${hook}. ${empathy} 최근 ${product}가 갑자기 언급되기 시작했는데, 처음엔 그냥 신기한 제품 하나 나온 줄 알았음. 하지만 문제는 리뷰였는데, 사람들이 ${review}라고 하면서 반응이 붙기 시작한 거. 물론 "${cleanSkeptic}"라고 생각할 수 있는데, 알고 보니 ${feature}라는 포인트가 있었고 가격도 ${price} 정도라 부담이 크지 않았음. 그래서 ${base} 느낌 찾던 사람들 사이에서 괜히 뜬 게 아니라는 말이 나오고 있다고 함.`,
  };

  return drafts[angle] || drafts.buzz;
}

function sanitizeScript(text) {
  return String(text || "")
    .replace(/^\s*\[(후킹|본문|의심\s*대화체|제품\s*소구점|마무리|최종\s*대본|메모|연결\s*상태)\]\s*/gm, "")
    .replace(/^\s*(후킹|본문|의심\s*대화체|제품\s*소구점|마무리|최종\s*대본|메모)\s*[:：]\s*/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function formatAiResult(data) {
  return sanitizeScript(data.script || data.title || currentHook());
}

async function renderScript() {
  const payload = collectPayload();
  const output = $("#scriptOutput");
  output.textContent = "AI가 최종 대본을 생성하는 중입니다...";
  $("#resultMeta").textContent = "AI 생성 중";

  try {
    const response = await fetch("/api/generate-script", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || "AI generation failed");
      error.needsApiKey = data.needsApiKey;
      throw error;
    }

    output.textContent = formatAiResult(data);
    $("#resultMeta").textContent = `${data.angle || payload.scriptType} · AI 생성`;
  } catch (error) {
    output.textContent = sanitizeScript(localDraft(payload));
    $("#resultMeta").textContent = error.needsApiKey ? "AI 미연결 · 로컬 임시 초안" : "AI 오류 · 로컬 임시 초안";
    showToast(error.needsApiKey ? "AI 키가 없어 임시 초안을 만들었어요" : "AI 호출 실패, 임시 초안으로 보여줘요");
  }
}

function addImagePreview(file) {
  if (!file || !file.type.startsWith("image/")) return;

  const reader = new FileReader();
  reader.addEventListener("load", () => {
    state.previews.push(reader.result);
    renderPreviews();
  });
  reader.readAsDataURL(file);
}

function renderPreviews() {
  const grid = $("#previewGrid");
  grid.innerHTML = "";

  state.previews.forEach((src, index) => {
    const img = document.createElement("img");
    img.src = src;
    img.alt = `업로드 이미지 ${index + 1}`;
    grid.appendChild(img);
  });
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 1800);
}

$$(".channel-card").forEach((card) => {
  card.addEventListener("click", () => {
    state.channel = card.dataset.channel;
    selectButton($$(".channel-card"), card);
  });
});

$$(".type-card").forEach((card) => {
  card.addEventListener("click", () => {
    state.scriptType = card.dataset.type;
    state.flow = card.dataset.flow;
    state.selectedHookIndex = 0;
    state.customHookTouched = false;
    selectButton($$(".type-card"), card);
    updateSummaries();
  });
});

$$("[data-next]").forEach((button) => {
  button.addEventListener("click", () => {
    const nextStep = Number(button.dataset.next);
    if (validateStep(nextStep)) setStep(nextStep);
  });
});

$$("[data-prev]").forEach((button) => {
  button.addEventListener("click", () => setStep(Number(button.dataset.prev)));
});

$$("[data-step-jump]").forEach((button) => {
  button.addEventListener("click", () => {
    const target = Number(button.dataset.stepJump);
    if (target <= state.step) setStep(target);
  });
});

Object.values(fields).forEach((field) => {
  field?.addEventListener("input", () => {
    updateSummaries();
    if (field === fields.customHook) {
      state.customHookTouched = true;
    }
    if (state.step === 3) renderHookOptions();
  });
});

$("#imageInput").addEventListener("change", (event) => {
  Array.from(event.target.files).forEach(addImagePreview);
});

document.addEventListener("paste", (event) => {
  Array.from(event.clipboardData?.files || []).forEach(addImagePreview);
});

$("#copyScript").addEventListener("click", async () => {
  const text = $("#scriptOutput").textContent;
  try {
    await navigator.clipboard.writeText(text);
    showToast("대본을 복사했어요");
  } catch {
    showToast("복사 권한을 확인해 주세요");
  }
});

$("#regenerate").addEventListener("click", () => {
  const options = hooks();
  state.selectedHookIndex = (state.selectedHookIndex + 1) % options.length;
  state.customHookTouched = false;
  state.generationNonce += 1;
  if (fields.customHook) fields.customHook.value = currentHook();
  renderScript();
  showToast("다른 후킹으로 다시 만들었어요");
});

updateSummaries();
