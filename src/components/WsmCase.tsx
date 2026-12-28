import { Fragment, type ReactNode } from 'react';
import { projects } from '../data/projects';
import { demo, hard, intro, problem, sections, solution, status, tradeoffs } from '../data/wsmCase';
import { createT } from '../i18n';
import type { Locale, Text } from '../types';
import { CaseContact, CaseFooter, Wire } from './CaseParts';
import { ExternalLink } from './ExternalLink';
import { PageTop } from './PageTop';
import { ToTop } from './ToTop';

const links = projects.find((p) => p.id === 'wsm')?.links ?? [];
const href = (kind: 'marketplace' | 'code') => {
  const link = links.find((l) => l.kind === kind);
  if (!link) throw new Error(`The wsm project has no ${kind} link`);
  return link.href;
};

/** The Workspace Agent Session Manager case study: the problem, a recording, how it works and what was hard. */
export function WsmCase({ locale }: { locale: Locale }) {
  const t = createT(locale);
  const newTab = ` (${t('link.newTab')})`;
  const L = (text: Text) => text[locale];

  const section = (id: string, className: string, children: ReactNode) => (
    <section id={id} className={`cs-section${className}`} aria-labelledby={`${id}-title`} tabIndex={-1}>
      <h2 id={`${id}-title`} className="cs-h2">
        {L(sections.find((s) => s.id === id)!.title)}
      </h2>
      {children}
    </section>
  );
  const cards = (points: Array<{ title: Text; body: Text }>) => (
    <ul className="cs-cards">
      {points.map((point) => (
        <li key={point.title.en}>
          <h3 className="cs-h3">{L(point.title)}</h3>
          <p>{L(point.body)}</p>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="cs" id="top">
      <a className="skip" href="#case">
        {t('case.skip')}
      </a>
      <PageTop locale={locale} page="wsm" />

      <main id="case" className="cs-main" tabIndex={-1}>
        <section className="cs-hero cs-hero--wide" aria-labelledby="case-title">
          <div className="cs-hero__text">
            <h1 id="case-title" className="cs-h1 cs-h1--long">
              {intro.title}
            </h1>
            <p className="cs-lead">{L(intro.lead)}</p>
            <ul className="actions cs-actions">
              <li>
                <ExternalLink className="btn btn--primary" href={href('marketplace')} hint={newTab}>
                  {t('link.marketplace')}
                </ExternalLink>
              </li>
              <li>
                <ExternalLink className="btn" href={href('code')} hint={newTab}>
                  {t('case.code')}
                </ExternalLink>
              </li>
            </ul>
          </div>
          <dl className="cs-facts">
            {intro.facts.map((fact) => (
              <div key={fact.label.en}>
                <dt>{L(fact.label)}</dt>
                <dd>{L(fact.value)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <nav className="cs-toc" aria-label={t('case.toc')}>
          <ol>
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{L(s.title)}</a>
              </li>
            ))}
          </ol>
        </nav>

        {section(
          'problem',
          '',
          <>
            <div className="cs-prose">
              {problem.body.map((p) => (
                <p key={p.en}>{L(p)}</p>
              ))}
            </div>
            {cards(problem.points)}
          </>,
        )}

        {section(
          'demo',
          '',
          <>
            <p className="cs-prose">{L(demo.intro)}</p>
            <figure className="cs-video">
              {/* Nothing is downloaded but the picture until someone presses play. */}
              <video src={demo.video} poster={demo.poster} width={1760} height={1100} controls muted playsInline preload="none" aria-label={L(demo.label)} />
              <figcaption>{L(demo.caption)}</figcaption>
            </figure>
          </>,
        )}

        {section(
          'solution',
          ' cs-dark',
          <>
            <p className="cs-prose">{L(solution.intro)}</p>
            <figure className="cs-flow" data-loop="">
              <ol aria-label={L(solution.diagram.label)}>
                {solution.diagram.nodes.map((node, i) => (
                  <Fragment key={node.title.en}>
                    {i > 0 && <Wire label={L(solution.diagram.wires[i - 1]!)} />}
                    <li className="cs-node">
                      <span className={`cs-node__role${i === 1 ? ' cs-node__role--check' : ''}`}>{L(node.role)}</span>
                      <strong>{L(node.title)}</strong>
                      <span>{L(node.body)}</span>
                    </li>
                  </Fragment>
                ))}
              </ol>
            </figure>
          </>,
        )}

        {section('hard', '', cards(hard))}

        {section(
          'tradeoffs',
          '',
          <dl className="cs-tradeoffs">
            {tradeoffs.map((item) => (
              <div key={item.title.en}>
                <dt>{L(item.title)}</dt>
                <dd>{L(item.body)}</dd>
              </div>
            ))}
          </dl>,
        )}

        {section('status', ' cs-section--split', <p className="cs-prose">{L(status)}</p>)}

        {section('contact', ' cs-contact', <CaseContact locale={locale} />)}
      </main>

      <CaseFooter locale={locale} />
      <ToTop locale={locale} />
    </div>
  );
}
