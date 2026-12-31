import React, { useEffect, useState } from 'react';
import { Field, CheckRow, SuggestionField, ChoiceOptions, TranslationOptions } from './Fields';
import { useProfileForm, ChangedFields, DeleteForm, DeleteControls, intervals } from './ProfileForm';
import { SiteDesign } from './SiteDesign';

const sections = [
  ['design', 'Site design'], ['personal', 'Personal information'], ['affiliations', 'Affiliations'],
  ['practice', 'Preferences'], ['privacy', 'Privacy'], ['account', 'Delete account']
];

function SectionTitle({ title, children }) {
  return <div className="section-title">
    <h2>{title}</h2>
    {children && <p>{children}</p>}
  </div>;
}

function Account({ config }) {
  return (
    <section id="account" className="profile-section profile-account">
      <a href={config.loginSettingsUrl}>Account access and password →</a>
      <SectionTitle title="Delete account">{config.help.confirm_delete}</SectionTitle>
      <DeleteControls />
    </section>
  );
}

function ProfileFields({ config, values, set }) {
  const { choices, translations, labels, help, suggestions, unconfirmedEmail } = config;
  const initials = values.name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('');
  const input = id => ({ id, value: values[id], onChange: event => set(id, event.target.value) });
  const select = (id, label, hint, format = value => value) => (
    <Field id={id} label={label} help={hint}>
      <select {...input(id)} aria-describedby={hint ? id + '-help' : undefined}>
        <ChoiceOptions choices={choices[id]} value={values[id]} format={format} />
      </select>
    </Field>
  );
  const suggestion = (id, label) => <SuggestionField id={id} label={label} url={suggestions[id]}
    value={values[id]} onChange={value => set(id, value)} />;
  const check = (id, label, description) => <CheckRow label={label} description={description}
    checked={values[id]} onChange={value => set(id, value)} />;

  return <>
    <section id="personal" className="profile-section">
      <SectionTitle title="Personal information">Your details and preferred language.</SectionTitle>
      <div className="profile-photo">
        <span aria-hidden="true">{initials || 'M'}</span>
        <div>
          <strong>Profile photo</strong>
          <p>Managed through Gravatar using your account email.</p>
          <a href="https://gravatar.com/" target="_blank" rel="noreferrer">Change photo on Gravatar ↗</a>
        </div>
      </div>
      <div className="profile-fields">
        <Field id="name" label={labels.Name}>
          <input {...input('name')} autoComplete="name" maxLength={60} />
        </Field>
        <Field id="email" label="Email address" help={unconfirmedEmail && 'Awaiting confirmation at ' + unconfirmedEmail}>
          <input {...input('email')} type="email" autoComplete="email" required />
        </Field>
        {select('gender', labels.Gender)}
        {select('language', labels.Language)}
        <div className="wide">
          <Field id="translation" label="Preferred Bible translation">
            <select {...input('translation')}>
              <TranslationOptions translations={translations} value={values.translation} />
            </select>
          </Field>
        </div>
      </div>
    </section>
    <section id="affiliations" className="profile-section">
      <SectionTitle title="Affiliations">Your country, church, and memorization group.</SectionTitle>
      <div className="profile-fields">
        {suggestion('country', labels.Country)}
        {values.country === 'United States' && suggestion('american_state', labels.State)}
        {suggestion('church', labels.Church)}
        <div className={values.country === 'United States' ? '' : 'wide'}>{suggestion('group', labels.Group)}</div>
      </div>
      <div className="section-links">
        <a href={config.churchUrl}>My church →</a><a href={config.groupUrl}>My group →</a>
      </div>
    </section>
    <section id="practice" className="profile-section">
      <SectionTitle title="Preferences">Practice</SectionTitle>
      <div className="profile-fields">
        {select('time_allocation', 'Daily target', 'Choose a realistic amount of time for each day.', n => n + ' minutes per day')}
        {select('reminder_freq', labels['Reminder frequency'])}
        {select('max_interval', 'Maximum repetition interval', '1 year is recommended by Memverse.', n => intervals[n])}
        {select('mnemonic_use', 'First-letter prompts', 'Learning shows prompts while learning a verse.')}
      </div>
      <details className="setting-help">
        <summary>About review timing and prompts</summary>
        <p>We recommend a maximum interval of one year. Lower the maximum interval if you want to revisit memorized verses more often.</p>
        <p>First-letter prompts display the first letter of each word. “Always” can help when catching up after time away.</p>
        <p>Memverse recommends setting a daily target at about half the time you think you can spend, to keep your goal realistic.</p>
      </details>
      <div className="profile-checks">
        {check('auto_work_load', help.pending, help.pending_help)}
        {check('sync_subsections', labels['Synchronize subsections'], 'Review verses within a subsection on the same day, with the same interval. Use with caution.')}
        {check('all_refs', labels['Test all references'], 'Review references for every verse, rather than only the first verse of each passage.')}
        {check('show_echo', labels['Always show feedback'], help.feedback_help)}
      </div>
    </section>
    <section id="privacy" className="profile-section">
      <SectionTitle title="Privacy" />
      {check('show_email', 'Show my email address to members who view my profile')}
      <h3>Email</h3>
      {check('newsletters', labels['Receive newsletters'], 'Receive Memverse newsletters by email.')}
    </section>
    <Account config={config} />
  </>;
}

export function Profile({ config }) {
  const { canSwitch, authenticityToken } = config;
  const links = canSwitch ? sections : sections.slice(1);
  const [active, setActive] = useState(links[0][0]);
  const [dark, setDark] = useState(document.body.dataset.theme === 'dark');
  const { values, saved, changes, dirty, busy, error, set, discard, submit } = useProfileForm(config);

  useEffect(() => {
    const updateTheme = () => setDark(document.body.dataset.theme === 'dark');
    const updateSection = () => {
      const current = links.filter(([id]) => document.getElementById(id).getBoundingClientRect().top <= 48);
      const bottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 1;
      setActive(bottom ? 'account' : (current[current.length - 1] || links[0])[0]);
    };
    updateTheme();
    const target = links.find(([id]) => '#' + id === window.location.hash);
    if (target) document.getElementById(target[0]).scrollIntoView();
    document.addEventListener('heritage:theme', updateTheme);
    window.addEventListener('scroll', updateSection, { passive: true });
    return () => {
      document.removeEventListener('heritage:theme', updateTheme);
      window.removeEventListener('scroll', updateSection);
    };
  }, [canSwitch]);

  const status = busy ? 'Saving…' : values.design !== saved.design ? 'Switch to Classic when you save'
    : dirty ? 'Unsaved changes' : 'All changes saved';

  return <main className="profile-main">
    <p className="profile-breadcrumb"><a href={config.dashboardUrl}>Account</a><span>/</span>Profile</p>
    <div className="profile-heading"><h1>Profile &amp; preferences</h1></div>
    <div className="profile-layout">
      <aside className="profile-nav">
        <nav aria-label="Profile sections">
          {links.map(([id, label], index) => <a key={id} href={'#' + id} aria-current={active === id ? 'location' : undefined}>
            <span>{String(index + 1).padStart(2, '0')}</span>{label}
          </a>)}
        </nav>
      </aside>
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
    </div>
    <DeleteForm config={config} />
  </main>;
}
