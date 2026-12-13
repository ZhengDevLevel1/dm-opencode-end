export type MascotModel = "Diana" | "Ava";

export const MASCOT_MODEL_EVENT = "flower:mascot-model";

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
