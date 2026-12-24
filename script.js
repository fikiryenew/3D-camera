(() => {
  const girlRig = document.getElementById("girlRig");
  const faceTarget = document.getElementById("faceTarget");
  const eyeLeft = document.getElementById("eyeLeft");
  const eyeRight = document.getElementById("eyeRight");
  const pupilLeft = document.getElementById("pupilLeft");
  const pupilRight = document.getElementById("pupilRight");
  const speechBubble = document.getElementById("speechBubble");

  if (!girlRig || !faceTarget || !eyeLeft || !eyeRight || !pupilLeft || !pupilRight) return;

  const pointer = {
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
    hasEntered: false,
    isTouchingFace: false,
    wasSadBefore: false,
    activePointerId: null
  };

  const anim = {
    rotX: 0,
    rotY: 0,
    shiftX: 0,
    shiftY: 0,
    leftX: 0,
    leftY: 0,
    rightX: 0,
    rightY: 0
  };

  const CONFIG = {
    maxRotY: 16,
    maxRotX: 11,
    maxShift: 14,
    maxPupilOffset: 6.5,
    curiousRadius: 195,
    bodyEase: 0.08,
    eyeEase: 0.2,
    bubbleDelayMs: 240,
    bubbleDurationMs: 2400
  };

  let currentState = "idle";
  let bubbleDelayTimer = null;
  let bubbleHideTimer = null;
  let blinkTimer = null;
  let rafId = null;

  const lerp = (a, b, t) => a + (b - a) * t;

  const setMoodClass = (nextState) => {
    if (currentState === nextState) return;
    currentState = nextState;
    girlRig.classList.remove("state-idle", "state-happy", "state-curious", "state-sad");
    girlRig.classList.add(`state-${nextState}`);
  };

  const queueBubble = (message, delay = CONFIG.bubbleDelayMs) => {
    if (!speechBubble) return;
    clearTimeout(bubbleDelayTimer);
    clearTimeout(bubbleHideTimer);

    bubbleDelayTimer = setTimeout(() => {
      speechBubble.classList.remove("show");
      requestAnimationFrame(() => {
        speechBubble.textContent = message;
        speechBubble.classList.add("show");
      });

      bubbleHideTimer = setTimeout(() => {
        speechBubble.classList.remove("show");
      }, CONFIG.bubbleDurationMs);
    }, delay);
  };

  const isOverFace = (clientX, clientY) => {
    const rect = faceTarget.getBoundingClientRect();
    return (
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom
    );
  };

  const evaluateExpression = () => {
    if (pointer.isTouchingFace) {
      pointer.wasSadBefore = true;
      setMoodClass("sad");
      queueBubble("Hey! That tickles! 🥺", 40);
      return;
    }

    if (!pointer.hasEntered) {
      setMoodClass("idle");
      return;
    }

    const rect = faceTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dist = Math.hypot(pointer.x - cx, pointer.y - cy);

    if (pointer.wasSadBefore) {
      pointer.wasSadBefore = false;
      setMoodClass("happy");
      queueBubble("Yay! You're back! 💜", 240);
      return;
    }

    if (dist < CONFIG.curiousRadius) {
      setMoodClass("curious");
    } else {
      setMoodClass("happy");
    }
  };

  const handlePointerMove = (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;

    if (!pointer.hasEntered) {
      pointer.hasEntered = true;
      setMoodClass("happy");
      queueBubble("Yay! You're here! 💜", 120);
    }

    if (e.pointerType === "mouse" || pointer.activePointerId === e.pointerId) {
      pointer.isTouchingFace = isOverFace(e.clientX, e.clientY);
      evaluateExpression();
    }
  };

  const handlePointerDown = (e) => {
    pointer.activePointerId = e.pointerId;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.hasEntered = true;

    if (isOverFace(e.clientX, e.clientY)) {
      pointer.isTouchingFace = true;
      evaluateExpression();
    } else if (currentState === "idle") {
      setMoodClass("happy");
      queueBubble("Yay! You're here! 💜", 120);
    }
  };

  const handlePointerUpOrCancel = (e) => {
    if (pointer.activePointerId === e.pointerId) {
      pointer.activePointerId = null;
    }
    if (pointer.isTouchingFace) {
      pointer.isTouchingFace = false;
      evaluateExpression();
    }
  };

  window.addEventListener("pointerdown", handlePointerDown, { passive: true, capture: true });
  window.addEventListener("pointermove", handlePointerMove, { passive: true, capture: true });
  window.addEventListener("pointerup", handlePointerUpOrCancel, { passive: true, capture: true });
  window.addEventListener("pointercancel", handlePointerUpOrCancel, { passive: true, capture: true });

  // Unconditional passive touchmove fallback for mobile browsers/WebViews
  window.addEventListener("touchmove", (e) => {
    if (e.touches && e.touches.length > 0) {
      const t = e.touches[0];
      pointer.x = t.clientX;
      pointer.y = t.clientY;
      pointer.hasEntered = true;
      pointer.isTouchingFace = isOverFace(t.clientX, t.clientY);
      evaluateExpression();
    }
  }, { passive: true, capture: true });

  document.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") {
      pointer.isTouchingFace = false;
      pointer.hasEntered = false;
      pointer.x = window.innerWidth / 2;
      pointer.y = window.innerHeight / 2;
      setMoodClass("idle");
      if (speechBubble) speechBubble.classList.remove("show");
    }
  });

  const computePupilOffset = (eyeEl) => {
    const rect = eyeEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = pointer.x - cx;
    const dy = pointer.y - cy;
    const angle = Math.atan2(dy, dx);
    const travel = Math.min(CONFIG.maxPupilOffset, Math.hypot(dx, dy) / 26);
    return { x: Math.cos(angle) * travel, y: Math.sin(angle) * travel };
  };

  const tick = () => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    const normX = (pointer.x / w) * 2 - 1;
    const normY = (pointer.y / h) * 2 - 1;

    const targetRotY = normX * CONFIG.maxRotY;
    const targetRotX = -normY * CONFIG.maxRotX;
    const targetShiftX = normX * CONFIG.maxShift;
    const targetShiftY = normY * (CONFIG.maxShift * 0.6);

    anim.rotX = lerp(anim.rotX, targetRotX, CONFIG.bodyEase);
    anim.rotY = lerp(anim.rotY, targetRotY, CONFIG.bodyEase);
    anim.shiftX = lerp(anim.shiftX, targetShiftX, CONFIG.bodyEase);
    anim.shiftY = lerp(anim.shiftY, targetShiftY, CONFIG.bodyEase);

    girlRig.style.transform = `
      translate3d(${anim.shiftX.toFixed(2)}px, ${anim.shiftY.toFixed(2)}px, 0)
      rotateX(${anim.rotX.toFixed(2)}deg)
      rotateY(${anim.rotY.toFixed(2)}deg)
    `;

    const leftTarget = computePupilOffset(eyeLeft);
    const rightTarget = computePupilOffset(eyeRight);

    anim.leftX = lerp(anim.leftX, leftTarget.x, CONFIG.eyeEase);
    anim.leftY = lerp(anim.leftY, leftTarget.y, CONFIG.eyeEase);
    anim.rightX = lerp(anim.rightX, rightTarget.x, CONFIG.eyeEase);
    anim.rightY = lerp(anim.rightY, rightTarget.y, CONFIG.eyeEase);

    pupilLeft.style.transform = `translate3d(${anim.leftX.toFixed(2)}px, ${anim.leftY.toFixed(2)}px, 0)`;
    pupilRight.style.transform = `translate3d(${anim.rightX.toFixed(2)}px, ${anim.rightY.toFixed(2)}px, 0)`;

    rafId = requestAnimationFrame(tick);
  };

  const blink = (doubleBlink = false) => {
    eyeLeft.classList.add("blinking");
    eyeRight.classList.add("blinking");

    setTimeout(() => {
      eyeLeft.classList.remove("blinking");
      eyeRight.classList.remove("blinking");
      if (doubleBlink) {
        setTimeout(() => blink(false), 165);
      }
    }, 135);
  };

  const scheduleBlink = () => {
    const delay = 2300 + Math.random() * 3400;
    blinkTimer = setTimeout(() => {
      blink(Math.random() < 0.25);
      scheduleBlink();
    }, delay);
  };

  window.addEventListener("pagehide", () => {
    cancelAnimationFrame(rafId);
    clearTimeout(blinkTimer);
    clearTimeout(bubbleDelayTimer);
    clearTimeout(bubbleHideTimer);
  }, { once: true });

  scheduleBlink();
  rafId = requestAnimationFrame(tick);
})();