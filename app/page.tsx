import { profile, stats, skills, layers, experience, projects, featured, education, training } from "./data";
import type { Project } from "./data";
import Nav from "../components/Nav";
import Studio from "../components/Studio";

const onPhone = featured.map((name) => projects.find((p) => p.name === name)!);
const more = projects.filter((p) => !featured.includes(p.name));

// data-k numbers the camera shots. See lib/studio.ts before changing them.
export default function Home() {
  return (
    <>
      <Studio />
      <Nav />
      <main>
        <section id="top" className="pad" data-k={0}>
          <h1>{profile.name}</h1>
          <div className="glass">
            <b>{profile.title}</b>
            <p>
              I build and ship mobile apps, the web front ends beside them and the services behind them. Based in{" "}
              {profile.location}.
            </p>
            <div className="links">
              <a href="#projects">View my work</a>
              <a href={profile.resumeUrl} download>
                Download resume
              </a>
            </div>
          </div>
        </section>

        <section id="skills" className="cap pad" data-k={1}>
          <div className="glass">
            <h2>Taken apart, layer by layer</h2>
            <p>A finished app is a stack of parts most people never see. These five are the ones I work on.</p>
          </div>
        </section>
        {layers.map((l, i) => (
          <section key={l.name} className="cap pad" data-k={2 + i}>
            <div className="glass">
              <h2>{l.name}</h2>
              <p>{l.text}</p>
              <p className="use">
                {(l.items ?? skills.filter((g) => l.groups?.includes(g.group)).flatMap((g) => g.items)).join(", ")}
              </p>
            </div>
          </section>
        ))}

        {onPhone.map((p, i) => (
          <section key={p.name} id={i === 0 ? "projects" : undefined} className="cap pad" data-k={7 + i}>
            <div className="glass">
              <h2>{p.name}</h2>
              <p>{p.description}</p>
              <p className="use">{p.stack.join(", ")}</p>
              <StoreLinks project={p} />
              {i === 0 && <small>Phone screens here are illustrations, not app captures.</small>}
            </div>
          </section>
        ))}

        <div className="solid pad" id="solid">
          <div className="glass">
            <h2>More projects</h2>
            <ul id="more">
              {more.map((p) => (
                <li key={p.name}>
                  <h3>{p.name}</h3>
                  <div>
                    <p>
                      {p.description}
                      <b>
                        {p.kind}: {p.stack.join(", ")}
                      </b>
                    </p>
                    <StoreLinks project={p} />
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <section id="experience" className="glass">
            <h2>Experience</h2>
            <ul id="stats">
              {stats.map((s) => (
                <li key={s.label}>
                  <b>{s.value}</b>
                  <span>{s.label}</span>
                </li>
              ))}
            </ul>
            {experience.map((job) => (
              <div className="job" key={job.company}>
                <div>
                  <h3>{job.role}</h3>
                  <p>
                    {job.company}
                    <br />
                    {job.period}
                  </p>
                </div>
                <ul>
                  {job.points.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            ))}
            <div className="job">
              <h3>Education</h3>
              <ul>
                {education.map((e) => (
                  <li key={e.degree}>
                    {e.degree}
                    <br />
                    <span>
                      {e.school}, {e.period}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="job">
              <h3>Courses and training</h3>
              <ul>
                {training.map((t) => (
                  <li key={t.course}>
                    {t.course}
                    <br />
                    <span>{t.provider}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        <section id="contact" className="pad" data-k={11}>
          <h2>Say hello</h2>
          <div className="glass">
            <a className="big" href={`mailto:${profile.email}`}>
              {profile.email}
            </a>
            <a className="big" href={`tel:${profile.phone.replace(/\s/g, "")}`}>
              {profile.phone}
            </a>
            <div className="row">
              <a href={profile.links.linkedin} target="_blank" rel="noreferrer">
                LinkedIn
              </a>
              <a href={profile.links.github} target="_blank" rel="noreferrer">
                GitHub
              </a>
              <a href={profile.links.medium} target="_blank" rel="noreferrer">
                Medium
              </a>
            </div>
            <p>
              © {new Date().getFullYear()} {profile.name}, {profile.location}
            </p>
          </div>
        </section>
      </main>
    </>
  );
}

function StoreLinks({ project }: { project: Project }) {
  if (!project.links) return null;
  return (
    <div className="links">
      {project.links.map((l) => (
        <a key={l.href} href={l.href} target="_blank" rel="noreferrer">
          {l.label}
        </a>
      ))}
    </div>
  );
}
