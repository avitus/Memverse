import React, { useState } from 'react';
import { Invitation } from './ModernPreview';
import { SuggestionField, ChoiceOptions, TranslationOptions } from './Fields';
import { useProfileForm, ChangedFields, DeleteForm, DeleteControls, intervals } from './ProfileForm';

const screenIcon = <svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65"><rect x="1.5" y="2.5" width="17" height="12" rx="1.5"/><path d="M10 14v3m-5 0h10"/></svg>;
const userIcon = <path d="M12 2a4.6 4.6 0 1 0 0 9.2A4.6 4.6 0 0 0 12 2ZM3 21v-1.4c0-4.1 4.3-6.6 9-6.6s9 2.5 9 6.6V21Z"/>;
const groupIcon = <path d="M12 2a4.2 4.2 0 1 0 0 8.4A4.2 4.2 0 0 0 12 2ZM5 21v-2.2c0-4 3.4-6.4 7-6.4s7 2.4 7 6.4V21ZM6.6 5.2A3.6 3.6 0 1 0 8 11a6.4 6.4 0 0 1-1.4-5.8ZM.5 19H3c0-2.9.9-4.7 2.9-6C2.6 13 .5 15.6.5 18ZM17.4 5.2A3.6 3.6 0 1 1 16 11a6.4 6.4 0 0 0 1.4-5.8ZM23.5 19H21c0-2.9-.9-4.7-2.9-6 3.3 0 5.4 2.6 5.4 5Z"/>;
const gearIcon = <path fillRule="evenodd" d="m9.5 1-.6 3-2 .9-2.6-1.6-3 3.9 2.1 2.1L3 11l-2.6 1.6 1.2 4.5 3.1-.1 1.3 1.6-.4 3 4.6 1.5 1.7-2.5h1.3l2 2.5 4.1-2-.6-3 1.1-1.6 3 .1 1-4.5-2.8-1.4-.5-1.9 2-2.1-3.2-3.6-2.7 1.6-1.9-.8-.5-3ZM12 7.5a4.6 4.6 0 1 0 0 9.2 4.6 4.6 0 0 0 0-9.2Z"/>;

function Panel({title,icon,children,wide=false}){
  return <section className={'cp-panel'+(wide?' cp-wide':'')}>
    <h2><svg aria-hidden="true" fill="currentColor" width="20" height="20" viewBox="0 0 24 24">{icon}</svg>{title}</h2>
    {children}
  </section>
}

function Help({ title, children, icon }){
  const [open,setOpen]=useState(false);
  return <span className="cp-help">
    <button type="button" aria-expanded={open} aria-label={'About '+title} onClick={()=>setOpen(!open)} onBlur={()=>setOpen(false)} onKeyDown={e=>{if(e.key==='Escape')setOpen(false)}}>
      <img width="16" height="16" alt="" src={icon}/>
    </button>
    {open&&<span role="status" className="cp-tip">{children}</span>}
  </span>
}

export function ClassicProfile({ config }) {
  const { choices, labels, help, translations, suggestions, infoIcon, authenticityToken } = config;
  const { values, set, dirty, changes, submit, discard, busy, error } = useProfileForm(config);
  const [unchanged, setUnchanged] = useState(false);
  const input = key => ({ id: 'user_' + key, value: values[key], onChange: event => set(key, event.target.value) });
  const row = (key, label, control, hint) => (
    <div className="cp-row">
      <div className="cp-label">
        <label htmlFor={'user_' + key}>{label}</label>
        {hint && <Help title={label} icon={infoIcon}>{hint}</Help>}
      </div>
      {control}
    </div>
  );
  const select = (key, label, hint, format = value => value) => row(key, label,
    <select {...input(key)}>
      <ChoiceOptions choices={choices[key]} value={values[key]} format={format} />
    </select>, hint);
  const affiliation = (key, label) => <SuggestionField className="cp-row" id={'user_' + key}
    label={label} url={suggestions[key]} value={values[key]} onChange={value => set(key, value)} />;
  const check = (key, label, hint) => (
    <div className="cp-check">
      <label><input id={'user_' + key} type="checkbox" checked={values[key]} onChange={e => set(key, e.target.checked)} />{label}</label>
      {hint && <Help title={label} icon={infoIcon}>{hint}</Help>}
      {key === 'sync_subsections' && <span className="cp-alert" title={config.syncWarning}>Experimental</span>}
    </div>
  );

  return <main className="cp cp-main">
    <div className="cp-heading">
      <h1>{labels['Update profile']}</h1>
      <div className="cp-current">{screenIcon}<span>You’re using</span><strong>Classic</strong></div>
    </div>
    <form action={config.designUrl} method="post">
      <input type="hidden" name="_method" value="patch" />
      <input type="hidden" name="authenticity_token" value={authenticityToken} />
      <input type="hidden" name="design" value="heritage" />
      <ChangedFields scope="draft" changes={changes} values={values} />
      <Invitation label={config.switchLabel} busy={busy} />
    </form>
    <form className="cp-edit" action={config.updateUrl} method="post" onSubmit={event => {
      setUnchanged(!dirty);
      submit(event);
    }}>
      <input type="hidden" name="_method" value="patch" />
      <input type="hidden" name="authenticity_token" value={authenticityToken} />
      <ChangedFields scope="classic_settings" changes={changes} values={values} />
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy} className="cp-grid">
        <Panel title="Personal Information" icon={userIcon}>
          <div className="cp-rows">
            {row('name', labels.Name, <input {...input('name')} autoComplete="name" maxLength={60} />)}
            {row('email', labels.Email, <input {...input('email')} type="email" autoComplete="email" required />)}
            {config.unconfirmedEmail && <p className="cp-pending">Awaiting confirmation at {config.unconfirmedEmail}</p>}
            {select('gender', labels.Gender)}
            {row('translation', labels.Translation,
              <select {...input('translation')}>
                <TranslationOptions translations={translations} value={values.translation} />
              </select>)}
            {select('language', labels.Language)}
          </div>
          <div className="cp-related"><a href="https://gravatar.com/" rel="noreferrer" target="_blank">Change profile photo on Gravatar ↗</a></div>
        </Panel>
        <Panel title="Affiliations" icon={groupIcon}>
          <div className="cp-rows">
            {affiliation('country', labels.Country)}
            {values.country === 'United States' && affiliation('american_state', labels.State)}
            {affiliation('church', labels.Church)}
            {affiliation('group', labels.Group)}
          </div>
          <div className="cp-related"><a href={config.churchUrl}>My Church</a><span>|</span><a href={config.groupUrl}>My Group</a></div>
        </Panel>
        <Panel title="Application Settings" icon={gearIcon} wide>
          <div className="cp-settings">
            <div className="cp-rows">
              {select('reminder_freq', labels['Reminder frequency'])}
              {select('time_allocation', labels['Target Time'], 'Choose a daily practice goal you can maintain.', n => n + ' Minutes per Day')}
              {select('max_interval', labels['Max Repetition Interval'], 'The longest time between reviews of a memorized verse. Memverse recommends one year.', n => intervals[n])}
              {select('mnemonic_use', labels['1st Letter Prompts'], 'Learning shows first letters while you learn a verse.')}
            </div>
            <div className="cp-checks">
              {check('auto_work_load', labels['Add verses as needed'], help.pending_help)}
              {check('sync_subsections', labels['Synchronize subsections'], 'Use with caution. This schedules verses in each subsection for the same day with the same interval.')}
              {check('all_refs', labels['Test all references'], 'Review every verse reference, including those within a passage.')}
              {check('show_echo', labels['Always show feedback'], help.feedback_help)}
              {check('show_email', 'Show my email on my profile')}
              {check('newsletters', labels['Receive newsletters'])}
            </div>
          </div>
        </Panel>
      </fieldset>
      <div className="cp-save">
        <div role="status">{busy ? 'Updating profile…' : dirty ? 'You have unsaved changes.' : unchanged ? 'No changes to save.' : ''}</div>
        {dirty && <button className="cp-link" disabled={busy} type="button" onClick={() => {
          discard();
          setUnchanged(false);
        }}>Discard changes</button>}
        <button className="cp-button" disabled={busy} type="submit">{labels['Update profile']}</button>
      </div>
    </form>
    <section className="cp-delete"><DeleteControls warning={help.confirm_delete} /></section>
    <DeleteForm config={config} />
  </main>;
}
