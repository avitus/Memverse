import React, { useEffect, useState } from 'react';

export const intervals = { 31: '1 Month', 91: '3 Months', 183: '6 Months', 273: '9 Months', 366: '1 Year' };

// Rails sends typed saved values and string form fields after validation failures.
function normalize(values, flags) {
  return Object.fromEntries(Object.entries(values).map(([id, value]) => [
    id, flags.includes(id) ? ['true', '1'].includes(String(value)) : String(value ?? '')
  ]));
}

export function useProfileForm(config) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(config.error);
  const [saved] = useState(() => normalize(config.saved, config.flags));
  const [values, setValues] = useState(() => ({ ...saved, ...normalize(config.edits, config.flags) }));
  const set = (id, value) => setValues(previous => ({ ...previous, [id]: value }));
  const changes = Object.keys(saved).filter(id => values[id] !== saved[id] &&
    (id !== 'american_state' || values.country === 'United States'));
  const dirty = changes.length > 0;

  useEffect(() => {
    const ready = () => setBusy(false);
    window.addEventListener('pageshow', ready);
    return () => window.removeEventListener('pageshow', ready);
  }, []);

  const discard = () => {
    setValues(saved);
    setError(null);
  };
  const submit = event => {
    if (busy || !dirty) event.preventDefault();
    else setBusy(true);
  };
  return { values, saved, changes, dirty, busy, error, set, discard, submit };
}

export function ChangedFields({ changes, values, scope }) {
  return changes.map(key => <input type="hidden" key={key} name={scope + '[' + key + ']'} value={String(values[key])} />);
}

export function DeleteForm({ config }) {
  return <form id="delete-profile" action={config.deleteUrl} method="post">
    <input type="hidden" name="_method" value="delete" />
    <input type="hidden" name="authenticity_token" value={config.authenticityToken} />
  </form>;
}

export function DeleteControls({ warning }) {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  return <>
    <button className="delete-disclosure" type="button" aria-expanded={open} onClick={() => {
      setOpen(!open);
      setConfirmation('');
    }}>{open ? 'Cancel account deletion' : 'Delete account'}</button>
    {open && <div className="delete-confirm">
      {warning && <p>{warning}</p>}
      <label htmlFor="confirm-delete">Type DELETE to confirm</label>
      <input id="confirm-delete" form="delete-profile" required pattern="DELETE" autoComplete="off"
        value={confirmation} onChange={e => setConfirmation(e.target.value)} />
      <button type="submit" form="delete-profile" disabled={confirmation !== 'DELETE'}>Permanently delete account</button>
    </div>}
  </>;
}
