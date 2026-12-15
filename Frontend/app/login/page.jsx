import Image from "next/image";
import { LoginForm } from "@/components/login-form";
import { BrandLockup } from "@/components/brand-lockup";

export default function LoginPage() {
  return (
    <main className="login-shell">
      <section className="login-panel">
        <BrandLockup className="login-top-brand" />
        <div className="login-form-wrap">
          <div className="login-intro">
            <span className="login-kicker">WELCOME BACK</span>
            <h1>Good to see you.</h1>
            <p>Sign in to continue to your workspace.</p>
          </div>
          <LoginForm />
          <p className="login-footnote">Access is managed by your workspace administrator.</p>
        </div>
        <p className="login-copyright">© 2026 IGCSM Foundation</p>
      </section>

      <aside className="login-art" aria-label="IGCSM Foundation community learning">
        <Image
          src="/images/igcsm-login-hero.png"
          alt="A mentor and learners working together in a bright community learning space"
          fill
          priority
          sizes="(max-width: 900px) 100vw, 58vw"
          className="login-art-image"
        />
        <div className="login-art-shade" />
        <div className="login-art-caption">
          <span className="art-pill"><span /> A workspace built around people</span>
          <h2>One team.<br />A shared purpose.</h2>
          <p>Your workspace for the people and work that move the foundation forward.</p>
        </div>
      </aside>
    </main>
  );
}
