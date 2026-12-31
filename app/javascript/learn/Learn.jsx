import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, Icon } from './Controls';
import { LearningRound } from './LearningRound';
import { Recall } from './Recall';
import { VersePicker } from './VersePicker';
import { searchMemoryVerses } from './search';

export function Learn({ config, toolsHost, search = searchMemoryVerses }) {
  const { labels } = config;
  const [list, setList] = useState(config.initial || []);
  const [picking, setPicking] = useState(false);
  const dialog = useRef(null);
  const current = list[0];

  useEffect(() => {
    if (!picking) return;
    dialog.current.showModal();
    dialog.current.querySelector('input').focus();
  }, [picking]);

  function open() {
    if (current) setPicking(true);
    else document.getElementById('learn-query').focus();
  }

  function choose(verse) {
    dialog.current?.close();
    setList(items => [verse, ...items.filter(item => item.id !== verse.id)]);
  }

  function add(verse) {
    setList(items => items.some(item => item.id === verse.id) ? items : [...items, verse]);
  }

  function remove(verse) {
    setList(items => items.filter(item => item.id !== verse.id));
  }

  function advance(repeat = false) {
    setList(([verse, ...rest]) => repeat ? [...rest, { ...verse, retry: true }] : rest);
  }

  const tools = <Button variant="quiet" aria-haspopup={current ? 'dialog' : undefined}
    aria-label={labels.practiceList + ' (' + list.length + ')'} onClick={open}>
    <Icon i="list" /><span>{labels.practiceList}</span><b>{list.length}</b>
  </Button>;
  const practiceList = toolsHost ? createPortal(tools, toolsHost) : tools;
  const picker = <VersePicker {...{ config, search, list, add, choose, remove }} />;
  return <main className="learn-page">
    {!current ? <>
      {practiceList}
      <header className="heading"><h1>{labels.title}</h1><p>{labels.empty}</p></header>
      {picker}
    </> : <>
      <Lesson key={current.id} verse={current} translation={config.translations?.[current.tl] || current.tl}
        labels={labels} list={list} practiceList={practiceList} choose={choose} advance={advance} open={open} />
      {picking && <dialog ref={dialog} aria-labelledby="learn-list" onClose={() => setPicking(false)}
        onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
        <div className="picker">
          <div className="row"><h2 id="learn-list">{labels.practiceList}</h2>
            <Button variant="quiet" aria-label={labels.close} onClick={() => dialog.current.close()}><Icon i="close" /></Button>
          </div>
          {picker}
        </div>
      </dialog>}
    </>}
  </main>;
}

function Lesson({ verse, translation, labels, list, practiceList, choose, advance, open }) {
  const count = list.length - 1;
  const [finished, setFinished] = useState(false);
  const stages = [labels.read, labels.gaps, labels.letters, labels.recall];
  const [stage, setStage] = useState(verse.retry ? 3 : 0);
  const [passed, setPassed] = useState([]);
  const [retry, setRetry] = useState([]);
  const [round, setRound] = useState(0);
  const heading = useRef(null);

  useEffect(() => {
    if (!verse.retry) heading.current.focus({ preventScroll: true });
  }, []);

  function go(index, words = []) {
    setFinished(false);
    setRetry(words);
    setStage(index);
    setRound(n => n + 1);
  }

  function next() {
    setPassed(previous => [...new Set([...previous, stage])]);
    go(stage + 1);
  }

  return <>
    {!finished && practiceList}
    <header className="heading">
      <div className="eyebrow">{verse.retry && stage === 3 ? labels.again : labels.title}</div>
      <h1 ref={heading} tabIndex={-1}>{verse.ref}</h1>
      <p className="sub">{translation}</p>
    </header>
    <nav className="steps" aria-label={labels.stages}>
      {stages.map((label, index) => {
        const done = passed.includes(index) && stage !== index;
        return <button key={index} type="button" aria-label={done ? label + ', ' + labels.complete : label}
          aria-current={stage === index ? 'step' : undefined} className={done ? 'passed' : ''}
          onClick={() => { if (stage !== index) go(index); }}>
          <span>{done ? <Icon i="check" size={15} /> : index + 1}</span>{label}
        </button>;
      })}
    </nav>
    <section key={round} className="learn-practice" aria-label={stages[stage]}>
      {stage === 0 && <>
        <p className="sub">{labels.readHelp}</p>
        <p className="learn-exercise" dir="auto">{verse.text}</p>
        <div className="actions">
          <Button variant="quiet" onClick={() => go(3)}>{labels.skip}</Button>
          <Button onClick={next}>{labels.fill}<Icon i="right" /></Button>
        </div>
      </>}
      {(stage === 1 || stage === 2) && <LearningRound text={verse.text} firstLetters={stage === 2}
        labels={labels} retry={retry} next={next} repeat={words => go(stage, words)} />}
      {stage === 3 && <Recall {...{ verse, labels, count, advance, open, finished, setFinished }} reset={() => go(3)} study={() => go(0)} />}
    </section>
    {!finished && <section className="nextline" aria-label={count ? labels.upNext : labels.practiceList}>
      <div className="row">{count > 0 && <span className="eyebrow">{labels.upNext}</span>}
        <Button variant="quiet" onClick={open}><Icon i="add" size={16} />{labels.addVerse}</Button>
      </div>
      {count > 0 &&
        <div className="queue">{list.slice(1, 3).map(verse =>
          <button key={verse.id} className="ref" type="button" onClick={() => choose(verse)}>
            {verse.ref} <small>{verse.tl}</small>{verse.retry && <small>{labels.again}</small>}<Icon i="right" size={16} />
          </button>)}</div>}
    </section>}
  </>;
}
