import { themeQuartz } from "ag-grid-community";

/** The simulator's AG Grid theme, read from the tokens in `globals.css`. */
export const gridTheme = themeQuartz.withParams({
  backgroundColor: "var(--grid-bg)",
  foregroundColor: "var(--fg)",
  textColor: "var(--fg)",
  subtleTextColor: "var(--fg-subtle)",
  headerBackgroundColor: "var(--grid-header)",
  headerTextColor: "var(--fg-muted)",
  headerFontWeight: 600,
  oddRowBackgroundColor: "var(--grid-row-alt)",
  rowHoverColor: "var(--grid-row-hover)",
  borderColor: "var(--grid-line)",
  accentColor: "var(--grid-accent)",
  fontFamily: "var(--font-sans)",
  fontSize: 13,
  rowHeight: 40,
  headerHeight: 36,
  wrapperBorderRadius: 7,
});
