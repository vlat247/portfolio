"use client";

import { ArrowUp, ArrowUpRight, Download, Mail } from "lucide-react";
import { profile } from "@/lib/profile";

type AboutSanctuaryProps = {
  onReplayJourney: () => void;
};

/**
 * Scene 6: Minimal, serene About Me, Skills, Experience & Contact interface
 * integrated on the left while the 3D Cozy Home & relaxing bear glow on the right.
 */
export function AboutSanctuary({ onReplayJourney }: AboutSanctuaryProps) {
  return (
    <div className="sanctuary-wrap">
      <div className="sanctuary-content">
        <p className="eyebrow">{profile.eyebrow}</p>
        <h2 className="sanctuary-title">{profile.headline}</h2>

        <div className="sanctuary-bio">
          {profile.bio.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>

        {/* Skills */}
        <section className="sanctuary-block" aria-labelledby="skills-heading">
          <span id="skills-heading" className="sanctuary-label">
            Skills &amp; Craft
          </span>
          <div className="sanctuary-skills">
            {profile.skills.map((group) => (
              <div key={group.category} className="skill-group">
                <h3 className="skill-group__title">{group.category}</h3>
                <ul className="skill-group__list">
                  {group.items.map((item) => (
                    <li key={item} className="skill-chip">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Experience Timeline */}
        <section className="sanctuary-block" aria-labelledby="experience-heading">
          <span id="experience-heading" className="sanctuary-label">
            Experience
          </span>
          <ol className="experience-list">
            {profile.experience.map((item, idx) => (
              <li key={idx} className="experience-item">
                <span className="experience-item__period">{item.period}</span>
                <div className="experience-item__body">
                  <h3 className="experience-item__role">{item.role}</h3>
                  <p className="experience-item__org">{item.organization}</p>
                  <p className="experience-item__summary">{item.summary}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Contact */}
        <section id="contact" className="sanctuary-block sanctuary-contact" aria-labelledby="contact-heading">
          <span id="contact-heading" className="sanctuary-label">
            Contact
          </span>
          <div className="contact-actions">
            <a href={`mailto:${profile.contact.email}`} className="contact-cta contact-cta--primary">
              <Mail size={14} />
              <span>{profile.contact.email}</span>
            </a>
            <a
              href={profile.contact.resumeUrl}
              download
              className="contact-cta contact-cta--secondary"
            >
              <Download size={14} />
              <span>{profile.contact.resumeLabel}</span>
            </a>
          </div>

          <div className="contact-socials">
            {profile.contact.socials.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target={link.external ? "_blank" : undefined}
                rel={link.external ? "noopener noreferrer" : undefined}
                className="about-link"
              >
                <span>{link.label}</span>
                <ArrowUpRight size={12} aria-hidden />
              </a>
            ))}
          </div>
        </section>

        <footer className="sanctuary-footer">
          <span>© {new Date().getFullYear()} {profile.name}</span>
          <button
            type="button"
            className="replay-btn"
            onClick={onReplayJourney}
          >
            <ArrowUp size={12} />
            <span>Back to orbit</span>
          </button>
        </footer>
      </div>

      {/* Transparent right column keeps the 3D cozy cottage & relaxing bear unobstructed */}
      <div className="sanctuary-spacer" aria-hidden />
    </div>
  );
}
