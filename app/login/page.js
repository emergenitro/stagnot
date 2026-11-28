import { Logo } from "@/components/icons";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="auth">
      <section className="auth-side">
        <div className="ripples" aria-hidden="true">
          <span /><span /><span /><span />
        </div>
        <span className="brand" data-enter>
          <Logo inverted /> Stagnot
        </span>
        <div data-enter="2" style={{ position: "relative" }}>
          <h1>Standing water, watched.</h1>
          <p>
            Stagnot tracks how long water sits in your vases and plant trays. It warns you when it is time to
            change it, and the tray drains itself before Aedes mosquitoes can breed.
          </p>
        </div>
        <div className="fact" data-enter="3">
          <b>&lt;1 day</b>
          <span>for an Aedes egg to hatch into a larva in the right conditions. NEA says to clear vases and plant plates on alternate days.</span>
        </div>
      </section>
      <section className="auth-main">
        <LoginForm />
      </section>
    </main>
  );
}
