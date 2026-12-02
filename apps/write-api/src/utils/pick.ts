export const pick = <Value>(list: readonly Value[], random: () => number) =>
  list[Math.floor(random() * list.length)] as Value;
