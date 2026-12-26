import { useId, useState } from "react";

/** One box and a Search button. The list changes when the search is sent, not on every key. */
export function SearchForm({ label, onSearch }: { label: string; onSearch: (text: string) => void }) {
  const [text, setText] = useState("");
  const id = useId();
  return (
    <form className="row search-row" onSubmit={(e) => { e.preventDefault(); onSearch(text.trim()); }} role="search">
      <div className="field" style={{ flex: 1, margin: 0 }}>
        <label htmlFor={id}>{label}</label>
        <input id={id} value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <button className="btn pri">Search</button>
    </form>
  );
}
