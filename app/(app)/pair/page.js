import { PairForm } from "./pair-form";

export const metadata = { title: "Add device" };

export default function PairPage() {
  return (
    <>
      <div className="page-head" data-enter>
        <div>
          <h1>Add a device</h1>
          <p>Each sensor registers itself with the hub the first time it goes online. Claim it with its pairing code.</p>
        </div>
      </div>
      <div className="split">
        <section className="card" data-enter="2">
          <PairForm />
        </section>
        <section className="card" data-enter="3">
          <div className="card-head"><h2>Where is the code?</h2></div>
          <ol className="steps">
            <li><span>Power the ESP32 and let it join Wi-Fi.</span></li>
            <li><span>Open the serial monitor at 115200 baud. It prints <code>Pairing code: ABC123</code> until the device is claimed.</span></li>
            <li><span>Enter the code here, name the spot and pick its type.</span></li>
          </ol>
        </section>
      </div>
    </>
  );
}
