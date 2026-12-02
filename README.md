# Large-Scale Data Grid

A customer grid that scrolls through a million rows (or ten million) without loading them: the browser asks for 100-row chunks by cursor, a Redis cache answers repeated chunks, PostgreSQL answers the rest from a keyset index, and live changes stream in without moving the row you are reading.

This is the real implementation behind the Large-Scale Data Grid simulator on Omar Abdelfattah's portfolio. The simulator explains the design step by step in the browser; this repository runs it.

Status: work in progress.
