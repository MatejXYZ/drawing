const toast = document.querySelector("#toast");
const actionSuccessSound = document.querySelector("#editor-action-sound");

let toastTimeoutId = 0;

const modalVisibleTime = 2500;

const playSuccessSound = () => {
  if (!actionSuccessSound) return;

  actionSuccessSound.currentTime = 0;

  const playPromise = actionSuccessSound.play();
  if (playPromise) {
    playPromise.catch(() => {});
  }
};

const showFeedback = (message, isError = false) => {
  if (!toast) return;

  const host = isError && document.querySelector("dialog[open]");
  (host || document.body).appendChild(toast);
  clearTimeout(toastTimeoutId);
  toast.textContent = message;
  toast.classList.toggle("error", isError);
  toast.classList.remove("visible");
  void toast.offsetWidth;
  toast.classList.add("visible");

  toastTimeoutId = window.setTimeout(() => {
    toast.classList.remove("visible");
  }, isError ? 5000 : modalVisibleTime);
};

export const showSuccessFeedback = (message) => {
  playSuccessSound();
  showFeedback(message);
};

export const showErrorFeedback = (message, error) => {
  console.error(error);
  showFeedback(message, true);
};
