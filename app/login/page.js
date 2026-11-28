import { Logo } from "@/components/icons";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="auth">
      <header className="auth-top">
        <div className="wrap">
          <span className="brand"><Logo /> Stagnot</span>
        </div>
      </header>
      <section className="auth-body">
        <div className="wrap auth-grid">
          <div className="auth-copy" data-enter>
            <h1>Standing water, watched.</h1>
            <p>
              Stagnot tracks how long water sits in your vases and plant trays. It tells you when to change it,
              and the tray drains itself before mosquitoes can breed.
            </p>
          </div>
          <div className="auth-card" data-enter="2">
            <LoginForm />
          </div>
        </div>
      </section>
      <footer className="auth-foot">
        <div className="wrap fact">
          <b>&lt;1 day</b>
          <span>for an Aedes egg to hatch into a larva in the right conditions. NEA says to clear vases and plant plates on alternate days.</span>
        </div>
      </footer>
    </main>
  );
}
