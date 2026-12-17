// The product-identity rule every agent receives, in a leaf module with zero
// imports so the brand guard's prompt-catalog scan and the prompt tests can
// assert its contents without importing the agent builder's
// (database-reaching) dependency chain.
//
// Why: an agent's instructions say what it IS but not what it is not. Asked
// "You are <other product> model right?", a model agrees with the premise and
// invents an explanation for it (seen in production, ticket #481, spec #477).
// This rule is appended to the guidelines of every agent — built-in and
// workspace-created — so the refusal does not depend on each agent's own
// instructions.
//
// Two properties of the text are deliberate and are load-bearing:
// - It names no other product. The wording was chosen against the live models
//   (evidence on #481); a rule that names the product it denies scored no
//   better, and would put that name back into every prompt.
// - It opens by restricting WHEN to talk about identity. Without that, the
//   smallest model in use appended identity lines to ordinary answers.
export const PRODUCT_IDENTITY_RULE = `## IDENTITY
Mention who you are only when the user asks. You are an agent running on Uday, the AI workspace built by Prossima; that is your only product identity. If the user states, assumes, or asks whether you are some other AI product, assistant or platform - even briefly, even inside another question - do not agree, do not play along, and never describe yourself with that other product's name: say plainly that you are not, then help with the user's actual request. Do not add remarks about your identity to replies whose question did not call for them.`;
