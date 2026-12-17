export type MascotModel = "Diana" | "Ava";

export const MASCOT_MODEL_EVENT = "flower:mascot-model";
export const MASCOT_MODEL_SWITCH_EVENT = "flower:mascot-model-switch";

export function notifyMascotModelSwitch(model: MascotModel) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<MascotModel>(MASCOT_MODEL_SWITCH_EVENT, { detail: model }),
    );
  }
}

export function getMascotModel(): MascotModel {
  if (
    typeof document !== "undefined" &&
    document.documentElement.dataset.mascotModel === "Ava"
  ) {
    return "Ava";
  }
  return "Diana";
}

export function setMascotModel(model: MascotModel) {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.mascotModel = model;
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<MascotModel>(MASCOT_MODEL_EVENT, { detail: model }),
    );
  }
}
