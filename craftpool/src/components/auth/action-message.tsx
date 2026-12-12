import type { ActionState } from "@/app/actions/auth";

export function ActionMessage({ state }: { state: ActionState }) {
  if (!state.error && !state.success) return null;
  return (
    <p role={state.error ? "alert" : "status"} className={state.error ? "form-error" : "form-success"}>
      {state.error ?? state.success}
    </p>
  );
}
