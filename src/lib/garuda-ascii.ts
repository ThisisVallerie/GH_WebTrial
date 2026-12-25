export const garudaCharacters = "2e#/+*";

export function garudaGrid(width: number, height: number) {
  const mobile = width < height * .8;
  const unit = mobile ? Math.min(width/52, height/122) : Math.min(width/98, height/91);
  return { mobile, unit, font: "bold " + unit*1.31 + "px monospace" };
}
