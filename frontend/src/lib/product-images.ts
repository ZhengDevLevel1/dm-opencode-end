const PRODUCT_IMAGE_LABELS = ["花束全貌", "花材特写", "包装细节", "随赠配件", "现场制作"];

export function productImageLabel(index: number): string {
  const label = PRODUCT_IMAGE_LABELS[index];
  if (label) return label;
  return `细节图${index + 1}`;
}
