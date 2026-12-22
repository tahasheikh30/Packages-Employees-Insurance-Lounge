type Props = { total: number; offset: number; size: number; onMove: (offset: number) => void; none?: string };

/** Which rows of a longer list are on screen, and the way to the others. */
export function Pager({ total, offset, size, onMove, none = "Nothing matches." }: Props) {
  if (total === 0) return <p className="hint">{none}</p>;
  return (
    <div className="pager">
      <p className="hint">Showing {offset + 1} to {Math.min(offset + size, total)} of {total.toLocaleString("en-PK")}</p>
      {total > size && (
        <div className="pager-moves">
          <button type="button" className="btn ghost sm" disabled={offset === 0} onClick={() => onMove(Math.max(0, offset - size))}>Previous page</button>
          <button type="button" className="btn ghost sm" disabled={offset + size >= total} onClick={() => onMove(offset + size)}>Next page</button>
        </div>
      )}
    </div>
  );
}
