import React, { useEffect, useState } from 'react';

export function Field({ id, label, help, children, className }) {
  return (
    <div className={className || 'profile-field'}>
      <label htmlFor={id}>{label}</label>
      {children}
      {help && <p id={id + '-help'}>{help}</p>}
    </div>
  );
}

export function CheckRow({ label, description, checked, onChange }) {
  return (
    <label className="profile-check">
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
      <span><strong>{label}</strong>{description && <small>{description}</small>}</span>
    </label>
  );
}

export function SuggestionField({ id, label, url, value, onChange, className }) {
  const [term, setTerm] = useState('');
  const [options, setOptions] = useState([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setOptions([]);
    setFailed(false);
    if (!term.trim() || term !== value) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(url + '?' + new URLSearchParams({ term }), {
          signal: controller.signal, headers: { Accept: 'application/json' }, credentials: 'same-origin'
        });
        if (!response.ok || response.redirected) throw new Error('Lookup failed');
        const names = await response.json();
        if (!controller.signal.aborted) setOptions(names.slice(0, 50));
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, url, value]);

  return (
    <Field id={id} label={label} className={className}>
      <input id={id} type="text" list={id + '-matches'} autoComplete="off" value={value}
        placeholder={'Enter your ' + label.toLowerCase()} onChange={event => {
          onChange(event.target.value);
          setTerm(event.target.value);
        }} />
      <datalist id={id + '-matches'}>
        {options.map(name => <option value={name} key={name} />)}
      </datalist>
      {failed && <p role="status">Suggestions unavailable. You can still type the name.</p>}
    </Field>
  );
}

export function ChoiceOptions({ choices, value, format }) {
  return <>
    {!choices.includes(value) && <option value={value} disabled>{value || 'Choose an option'}</option>}
    {choices.map(item => <option value={item} key={item}>{format(item)}</option>)}
  </>;
}

export function TranslationOptions({ translations, value }) {
  const groups = Object.entries(translations);
  return <>
    {!groups.some(([, items]) => items.some(([, code]) => code === value)) &&
      <option value={value} disabled>{value || 'Choose a translation'}</option>}
    {groups.map(([language, items]) => (
      <optgroup key={language} label={language}>
        {items.map(([name, code]) => <option value={code} key={code}>{name}</option>)}
      </optgroup>
    ))}
  </>;
}
