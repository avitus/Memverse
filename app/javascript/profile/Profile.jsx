import React, { useEffect, useState } from 'react';
import { Field, CheckRow, SuggestionField, ChoiceOptions, TranslationOptions } from './Fields';
import { useProfileForm, ChangedFields, DeleteForm, DeleteControls, intervals } from './ProfileForm';
import { SiteDesign } from './SiteDesign';

const icons = {
  personal: <><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/></>,
  affiliations: <><circle cx="9" cy="7" r="4"/><path d="M2 21v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v2M16 3a4 4 0 0 1 0 8m2 3a6 6 0 0 1 4 6v1"/></>,
  practice: <><path d="M3 7h5m6 0h7M3 17h9m6 0h3"/><circle cx="11" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></>
};

function PanelTitle({ icon, children }) {
  return <h2>
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{icons[icon]}</svg>
    {children}
  </h2>;
}

function Account({ config }) {
  return (
    <section id="account" className="profile-account">
      <a href={config.loginSettingsUrl}>Account access and password →</a>
      <DeleteControls warning={config.help.confirm_delete} />
    </section>
  );
}

function ProfileFields({ config, values, set }) {
  const { choices, translations, labels, help, suggestions, unconfirmedEmail } = config;
  const input = id => ({ id, value: values[id], onChange: event => set(id, event.target.value) });
  const select = (id, label, format = value => value) => (
    <Field id={id} label={label}>
      <select {...input(id)}>
        <ChoiceOptions choices={choices[id]} value={values[id]} format={format} />
      </select>
    </Field>
  );
  const suggestion = (id, label) => <SuggestionField id={id} label={label} url={suggestions[id]}
    value={values[id]} onChange={value => set(id, value)} />;
  const check = (id, label, description) => <CheckRow label={label} description={description}
    checked={values[id]} onChange={value => set(id, value)} />;

  return <div className="profile-grid">
    <section id="personal" className="profile-panel">
      <PanelTitle icon="personal">Personal information</PanelTitle>
      <div className="profile-fields">
        <Field id="name" label={labels.Name}>
          <input {...input('name')} autoComplete="name" maxLength={60} />
        </Field>
        <Field id="email" label="Email address" help={unconfirmedEmail && 'Awaiting confirmation at ' + unconfirmedEmail}>
          <input {...input('email')} type="email" autoComplete="email" required
            aria-describedby={unconfirmedEmail ? 'email-help' : undefined} />
        </Field>
        {select('gender', labels.Gender)}
        <Field id="translation" label={labels.Translation}>
          <select {...input('translation')}>
            <TranslationOptions translations={translations} value={values.translation} />
          </select>
        </Field>
        {select('language', labels.Language)}
      </div>
      <div className="section-links">
        <a href="https://gravatar.com/" target="_blank" rel="noreferrer">Change profile photo on Gravatar ↗</a>
      </div>
    </section>
    <section id="affiliations" className="profile-panel">
      <PanelTitle icon="affiliations">Affiliations</PanelTitle>
      <div className="profile-fields">
        {suggestion('country', labels.Country)}
        {values.country === 'United States' && suggestion('american_state', labels.State)}
        {suggestion('church', labels.Church)}
        {suggestion('group', labels.Group)}
      </div>
      <div className="section-links">
        <a href={config.churchUrl}>My church →</a><a href={config.groupUrl}>My group →</a>
      </div>
    </section>
    <section id="practice" className="profile-panel">
      <PanelTitle icon="practice">Application settings</PanelTitle>
      <div className="profile-settings">
        <div className="profile-fields">
          {select('reminder_freq', labels['Reminder frequency'])}
          {select('time_allocation', 'Daily target', n => n + ' minutes per day')}
          {select('max_interval', 'Maximum interval', n => intervals[n])}
          {select('mnemonic_use', 'First-letter prompts')}
          <details className="setting-help">
            <summary>About review timing and prompts</summary>
            <p>We recommend a maximum interval of one year. Lower the maximum interval if you want to revisit memorized verses more often.</p>
            <p>First-letter prompts display the first letter of each word. Choose “Learning” for prompts while you learn a verse, or “Always” when catching up after time away.</p>
            <p>Memverse recommends setting a daily target at about half the time you think you can spend, to keep your goal realistic.</p>
          </details>
        </div>
        <div className="profile-checks">
          {check('auto_work_load', help.pending, help.pending_help)}
          {check('sync_subsections', labels['Synchronize subsections'], 'Review verses within a subsection on the same day, with the same interval. Use with caution.')}
          {check('all_refs', labels['Test all references'], 'Review references for every verse, including those inside a passage.')}
          {check('show_echo', labels['Always show feedback'], help.feedback_help)}
          <div id="privacy">
            {check('show_email', 'Show my email address to members who view my profile')}
            {check('newsletters', labels['Receive newsletters'], 'Receive Memverse newsletters by email.')}
          </div>
        </div>
      </div>
    </section>
  </div>;
}

export function Profile({ config }) {
  const { canSwitch, authenticityToken } = config;
  const [dark, setDark] = useState(document.body.dataset.theme === 'dark');
  const { values, saved, changes, dirty, busy, error, set, discard, submit } = useProfileForm(config);

  useEffect(() => {
    const updateTheme = () => setDark(document.body.dataset.theme === 'dark');
    updateTheme();
    document.addEventListener('heritage:theme', updateTheme);
    return () => document.removeEventListener('heritage:theme', updateTheme);
  }, []);

  useEffect(() => {
    const { hash } = window.location;
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    if (target?.closest('.profile-main')) target.scrollIntoView();
  }, []);

  const status = busy ? 'Saving…' : values.design !== saved.design ? 'Switch to Classic when you save'
    : dirty ? 'Unsaved changes' : 'All changes saved';

  return <main className="profile-main">
    <p className="profile-breadcrumb"><a href={config.dashboardUrl}>Account</a><span>/</span>Profile</p>
    <div className="profile-heading"><h1>Profile &amp; preferences</h1></div>
    <form className="profile-form" action={config.updateUrl} method="post" onSubmit={submit}>
      <input type="hidden" name="_method" value="patch" />
      <input type="hidden" name="authenticity_token" value={authenticityToken} />
      <ChangedFields changes={changes} values={values} scope="settings" />
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy}>
        {canSwitch && <SiteDesign value={values.design} saved={saved.design} dark={dark} onChange={value => set('design', value)} />}
        <ProfileFields config={config} values={values} set={set} />
      </fieldset>
      <div className="profile-save">
        <div role="status"><strong>{status}</strong></div>
        <div className="save-buttons">
          <button type="button" disabled={!dirty || busy} onClick={discard}>Discard</button>
          <button type="submit" disabled={!dirty || busy}>Save changes</button>
        </div>
      </div>
    </form>
    <Account config={config} />
    <DeleteForm config={config} />
  </main>;
}
