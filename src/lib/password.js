// Mirrors the backend password policy so people see the rule before the server says no.
export function passwordProblems(pw, email = "") {
  const out = [];
  if (!pw || pw.length < 10) out.push("At least 10 characters");
  if (!/[A-Za-z]/.test(pw || "") || !/\d/.test(pw || "")) out.push("Letters and numbers");
  if (email && pw && pw.toLowerCase() === email.toLowerCase()) out.push("Must differ from the email");
  return out;
}
