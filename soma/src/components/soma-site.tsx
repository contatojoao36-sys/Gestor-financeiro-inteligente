"use client";

import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { bookingHref, site, whatsappHref } from "@/config/site";
import { sceneState } from "@/lib/scene-state";
import { SculptureStage } from "./sculpture-stage";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const CHAPTERS = [
  { id: "inicio", label: "Apresentação" },
  { id: "abordagem", label: "Abordagem" },
  { id: "cuidados", label: "Cuidados" },
  { id: "contato", label: "Sua experiência e contato" },
] as const;

const pad = (n: number) => String(n).padStart(2, "0");

export function SomaSite() {
  const root = useRef<HTMLDivElement>(null);
  const [chapter, setChapter] = useState(0);
  const [scrolled, setScrolled] = useState(false);

  const booking = bookingHref();
  const wa = whatsappHref();
  const external = booking.startsWith("http");
  const linkProps = external ? { target: "_blank", rel: "noopener noreferrer" } : {};

  useGSAP(
    () => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      sceneState.reducedMotion = reduce;

      // Capítulo visível → contador. Progresso contínuo → cena 3D.
      const sections = gsap.utils.toArray<HTMLElement>("[data-chapter]");
      sections.forEach((el, i) => {
        ScrollTrigger.create({
          trigger: el,
          start: "top 55%",
          end: "bottom 55%",
          onToggle: (self) => self.isActive && setChapter(i),
        });
        if (i > 0) {
          // A transição para o capítulo i acontece enquanto ele entra na tela.
          ScrollTrigger.create({
            trigger: el,
            start: "top bottom",
            end: "top 25%",
            scrub: true,
            onUpdate: (self) => {
              const base = i - 1;
              if (self.progress > 0 || sceneState.story >= base) {
                sceneState.story = Math.max(base, Math.min(i, base + self.progress));
              }
            },
          });
        }
      });

      ScrollTrigger.create({
        start: 40,
        end: "max",
        onToggle: (self) => setScrolled(self.isActive),
      });

      gsap.to(".indicator__fill", {
        scaleX: 1,
        ease: "none",
        scrollTrigger: { start: 0, end: "max", scrub: true },
      });

      if (reduce) {
        sceneState.intro = 1;
        return;
      }

      // Entrada orquestrada: um único momento.
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".hero__line", { yPercent: 40, opacity: 0, duration: 1.4, stagger: 0.14 }, 0.15)
        .from(".hero__lead, .indicator, .strip", { opacity: 0, y: 16, duration: 1, stagger: 0.1 }, 0.9)
        .from(".header > *", { opacity: 0, y: -10, duration: 0.8, stagger: 0.08 }, 0.3)
        .to(sceneState, { intro: 1, duration: 2.6, ease: "power2.out" }, 0);

      const xTo = gsap.quickTo(sceneState, "pointerX", { duration: 0.8, ease: "power3" });
      const yTo = gsap.quickTo(sceneState, "pointerY", { duration: 0.8, ease: "power3" });
      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        xTo((e.clientX / window.innerWidth) * 2 - 1);
        yTo((e.clientY / window.innerHeight) * 2 - 1);
      };
      window.addEventListener("pointermove", onMove, { passive: true });
      return () => window.removeEventListener("pointermove", onMove);
    },
    { scope: root },
  );

  return (
    <div ref={root}>
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      <SculptureStage dim={chapter > 0} />

      <header className="header" data-scrolled={scrolled}>
        <a className="brand" href="#inicio" aria-label={`${site.name}, ${site.tagline}: voltar ao início`}>
          <span className="brand__name">{site.name}</span>
          <span className="brand__sep" aria-hidden />
          <span className="brand__tag">{site.tagline}</span>
        </a>
        <nav className="nav" aria-label="Principal">
          <a href="#abordagem" aria-current={chapter === 1}>
            Abordagem
          </a>
          <a href="#cuidados" aria-current={chapter === 2}>
            Cuidados
          </a>
          <a href="#contato" aria-current={chapter === 3}>
            Contato
          </a>
        </nav>
        <a className="btn" href={booking} {...linkProps}>
          Agendar avaliação
          <ArrowRight className="arrow arrow--r" size={20} strokeWidth={1.6} aria-hidden />
        </a>
      </header>

      <main id="conteudo">
        {/* 01 — Apresentação */}
        <section id="inicio" className="chapter hero" data-chapter aria-labelledby="hero-title">
          <div className="hero__body">
            <h1 id="hero-title" className="hero__title">
              <span className="hero__line hero__line--1">O cuidado</span>
              <span className="hero__line hero__line--2">tem a sua</span>
              <span className="hero__line hero__line--3">
                forma<span className="hero__dot">.</span>
              </span>
            </h1>
            <p className="hero__lead">
              <span>Escuta, técnica e respeito</span> <span>à sua individualidade.</span>
            </p>
            <a className="indicator" href="#abordagem">
              <ArrowDown className="indicator__arrow arrow arrow--d" size={26} strokeWidth={1.4} aria-hidden />
              <span>Role para descobrir</span>
              <span className="indicator__track" aria-hidden>
                <span className="indicator__fill" />
              </span>
              <span aria-live="polite" aria-label={`Capítulo ${chapter + 1} de 4: ${CHAPTERS[chapter].label}`}>
                {pad(chapter + 1)} / 04
              </span>
            </a>
          </div>

          <div className="strip">
            <nav className="strip__links" aria-label="Atalhos">
              <a className="strip__link" href="#facial">
                Facial <ArrowRight className="arrow" size={18} strokeWidth={1.5} aria-hidden />
              </a>
              <a className="strip__link" href="#corporal">
                Corporal <ArrowRight className="arrow" size={18} strokeWidth={1.5} aria-hidden />
              </a>
              <a className="strip__link" href="#experiencia">
                Sua experiência <ArrowRight className="arrow" size={18} strokeWidth={1.5} aria-hidden />
              </a>
            </nav>
            <a className="talk" href={booking} {...linkProps}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="talk__thumb" src="/images/soma-detail.webp" alt="" width={152} height={96} loading="lazy" />
              <span className="talk__text">
                Vamos
                <br />
                conversar?
              </span>
              <ArrowRight className="talk__arrow arrow arrow--r" size={24} strokeWidth={1.5} aria-hidden />
            </a>
          </div>
        </section>

        {/* 02 — Abordagem */}
        <section id="abordagem" className="chapter approach" data-chapter aria-labelledby="abordagem-title">
          <div className="approach__grid">
            <div>
              <div className="chapter__head">
                <span className="chapter__num">02 / 04</span>
                <h2 id="abordagem-title" className="chapter__title">
                  Abordagem
                </h2>
              </div>
              <p className="approach__intro">
                Antes de qualquer técnica, a conversa. Cada atendimento parte da sua história, da sua rotina e do que
                faz sentido para você.
              </p>
              <ol className="steps">
                <li className="step">
                  <span className="step__num">01</span>
                  <div>
                    <h3 className="step__title">Primeiro contato</h3>
                    <p className="step__text">
                      Você conta o que procura, no seu tempo. Combinamos juntas o melhor momento para a avaliação.
                    </p>
                  </div>
                </li>
                <li className="step">
                  <span className="step__num">02</span>
                  <div>
                    <h3 className="step__title">Avaliação</h3>
                    <p className="step__text">
                      Um encontro individual para conhecer sua pele, seu corpo e suas expectativas antes de qualquer
                      procedimento.
                    </p>
                  </div>
                </li>
                <li className="step">
                  <span className="step__num">03</span>
                  <div>
                    <h3 className="step__title">Orientação do cuidado</h3>
                    <p className="step__text">
                      Você recebe uma proposta explicada passo a passo, com indicações e limites claros, para decidir
                      com segurança.
                    </p>
                  </div>
                </li>
              </ol>
            </div>
          </div>
        </section>

        {/* 03 — Cuidados */}
        <section id="cuidados" className="chapter care" data-chapter aria-labelledby="cuidados-title">
          <div className="chapter__head">
            <span className="chapter__num">03 / 04</span>
            <h2 id="cuidados-title" className="chapter__title">
              Cuidados
            </h2>
          </div>
          <div className="care__lists">
            {site.services.map((group) => (
              <div key={group.id} id={group.id} className="care__group">
                <h3>{group.title}</h3>
                <p>{group.intro}</p>
                <ul>
                  {group.items.map((item, i) => (
                    <li key={item}>
                      {item}
                      <span aria-hidden>{pad(i + 1)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="care__note">
            A indicação de cada cuidado acontece na avaliação. Nada é definido antes de conhecer você.{" "}
            <a href={booking} {...linkProps}>
              Agendar avaliação
            </a>
          </p>
        </section>

        {/* 04 — Sua experiência e contato */}
        <section id="contato" className="chapter contact" data-chapter aria-labelledby="contato-title">
          <div className="chapter__head">
            <span className="chapter__num">04 / 04</span>
            <h2 id="contato-title" className="chapter__title">
              Sua experiência
            </h2>
          </div>
          <div className="contact__grid">
            <div id="experiencia" className="experience">
              <p>
                Um atendimento de cada vez, com tempo para perguntar, entender e decidir. Você participa de cada
                escolha.
              </p>
              <p>A técnica acompanha a sua forma, e não o contrário.</p>
            </div>
            <div className="invite">
              <h3 className="invite__title">Vamos conversar?</h3>
              {wa ? (
                <a className="btn invite__btn" href={wa} target="_blank" rel="noopener noreferrer">
                  Agendar avaliação pelo WhatsApp
                  <ArrowRight className="arrow arrow--r" size={20} strokeWidth={1.6} aria-hidden />
                </a>
              ) : null}
              <ContactFacts />
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <span>
          © {new Date().getFullYear()} {site.name} — {site.tagline}
          {site.professional ? ` · ${site.professional}` : ""}
        </span>
        <span>
          Iluminação e textura:{" "}
          <a href="https://polyhaven.com" target="_blank" rel="noopener noreferrer">
            Poly Haven
          </a>{" "}
          (CC0)
        </span>
      </footer>

      <div className="mobile-bar">
        <span aria-hidden>{pad(chapter + 1)} / 04</span>
        <a className="btn" href={booking} {...linkProps}>
          Agendar avaliação
          <ArrowRight className="arrow arrow--r" size={18} strokeWidth={1.6} aria-hidden />
        </a>
      </div>

      <div className="chapter-counter" data-visible={chapter > 0} aria-hidden>
        <span>{pad(chapter + 1)} / 04</span>
        <span>{CHAPTERS[chapter].label}</span>
      </div>
    </div>
  );
}

function ContactFacts() {
  const rows: { label: string; value: React.ReactNode }[] = [];
  if (site.phone) {
    rows.push({ label: "Telefone", value: <a href={`tel:${site.phone.replace(/[^\d+]/g, "")}`}>{site.phone}</a> });
  }
  if (site.hours.length) {
    rows.push({ label: "Horários", value: site.hours.map((h) => <span key={h} className="block">{h}</span>) });
  }
  if (site.address) rows.push({ label: "Endereço", value: site.address });
  if (site.instagram) {
    const handle = site.instagram.replace(/^@/, "");
    rows.push({
      label: "Instagram",
      value: (
        <a href={`https://instagram.com/${handle}`} target="_blank" rel="noopener noreferrer">
          @{handle}
        </a>
      ),
    });
  }
  if (site.email) rows.push({ label: "E-mail", value: <a href={`mailto:${site.email}`}>{site.email}</a> });
  rows.push({ label: "Serviços", value: site.services.map((g) => g.title).join(" e ") });

  const hasChannel = !!(whatsappHref() || site.phone || site.email || site.instagram);

  return (
    <>
      <dl className="facts">
        {rows.map((r) => (
          <div key={r.label}>
            <dt>{r.label}</dt>
            <dd>{r.value}</dd>
          </div>
        ))}
      </dl>
      {!hasChannel && <p className="facts__empty">Os canais de agendamento serão publicados em breve.</p>}
    </>
  );
}
