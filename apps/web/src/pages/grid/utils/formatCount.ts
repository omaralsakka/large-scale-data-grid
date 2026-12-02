const COUNT = new Intl.NumberFormat("en-US");

export const formatCount = (value: number) => COUNT.format(value);
