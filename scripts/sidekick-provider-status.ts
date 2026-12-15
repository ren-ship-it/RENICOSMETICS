import { sidekickConfigured } from "../server/ai/sidekickReports";
import { classifySidekickProviderFailure } from "../server/ai/contextualSidekick";
import { invokeLLM } from "../server/_core/llm";

const configured = sidekickConfigured();
let reachable = false;
let result = "not_configured";

if (configured) {
  try {
    const response = await invokeLLM({
      model: "gpt-5-mini",
      maxTokens: 64,
      reasoning: { effort: "minimal" },
      messages: [
        { role: "system", content: "Return exactly OK." },
        { role: "user", content: "Health check" },
      ],
    });
    const content = response.choices?.[0]?.message?.content;
    reachable = typeof content === "string" && content.trim().length > 0;
    result = reachable ? "reachable" : "empty_response";
  } catch (error) {
    result = classifySidekickProviderFailure(error);
  }
}

console.log(JSON.stringify({ configured, reachable, result }));
if (configured && !reachable) process.exitCode = 1;
