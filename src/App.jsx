import { useState } from "react";
import {
  TravelHeader,
  TravelIntro,
  PlannerIntro,
  TravelOutro,
  TravelFooter,
} from "./features/common/TravelLanding.jsx";
import { useTripPlanner } from "./hooks/useTripPlanner.js";
import { SetupStep } from "./features/setup/SetupStep.jsx";
import { OptionsStep } from "./features/options/OptionsStep.jsx";
import { ItineraryStep } from "./features/itinerary/ItineraryStep.jsx";
export default function App() {
  const [step, setStep] = useState(1);
  const { mode, setupStep, optionsStep, itineraryStep } = useTripPlanner(
    step,
    setStep,
  );
  return (
    <>
      <TravelHeader mode={mode} />
      <main className="app-shell">
        <TravelIntro />
        <section
          id="planner"
          className="planner-layout options-flow"
          aria-label="Trip planner"
        >
          <PlannerIntro />
          <nav className="flow-progress" aria-label="Planning progress">
            {["Trip details", "Choose options", "Your itinerary"].map(
              (label, i) => (
                <span
                  key={label}
                  aria-current={step === i + 1 ? "step" : undefined}
                >
                  {i + 1}. {label}
                </span>
              ),
            )}
          </nav>
          <SetupStep {...setupStep} />
          <OptionsStep {...optionsStep} />
          <ItineraryStep {...itineraryStep} />
        </section>
        <TravelOutro />
      </main>
      <TravelFooter />
    </>
  );
}
