import { passwordRules } from "../utils/password";

type Props = {
  password: string;
};

// Checklist that turns green as the password meets each rule
function PasswordRequirements({ password }: Props) {
  return (
    <ul className="mt-3 space-y-1.5 text-sm" aria-live="polite">
      {passwordRules.map((rule) => {
        const met = rule.test(password);

        return (
          <li
            key={rule.id}
            className={`flex items-center gap-2 transition-colors ${
              met ? "text-green-600" : "text-gray-500"
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                met ? "bg-green-100 text-green-600" : "bg-gray-200 text-gray-400"
              }`}
            >
              {met ? "✓" : "•"}
            </span>
            {rule.label}
            <span className="sr-only">{met ? "(done)" : "(missing)"}</span>
          </li>
        );
      })}
    </ul>
  );
}

export default PasswordRequirements;
