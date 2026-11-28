import re
import math
import datetime
import logging
from typing import List, Dict, Any, Callable
from backend.config import settings
from ai_engine.llm import get_llm_client
from ai_engine.rag import rag_engine

logger = logging.getLogger(__name__)

class Tool:
    def __init__(self, name: str, description: str, func: Callable[[str], str]):
        self.name = name
        self.description = description
        self.func = func

    def run(self, input_text: str) -> str:
        try:
            return str(self.func(input_text.strip()))
        except Exception as e:
            return f"Error executing tool '{self.name}': {e}"

def tool_search_documents(query: str) -> str:
    """Searches indexed documents in RAG knowledge base."""
    matches = rag_engine.search(query, top_k=3)
    if not matches:
        return "No relevant documents found in knowledge base."
    return "\n".join(f"[{m['document']}]: {m['text'][:300]}..." for m in matches)

def tool_calculator(expression: str) -> str:
    """Evaluates mathematical expressions safely."""
    # Allow numbers, operators, parentheses, and math functions
    clean_expr = re.sub(r"[^0-9\+\-\*\/\%\.\(\)\,\s\w]", "", expression)
    allowed_names = {
        "sin": math.sin, "cos": math.cos, "tan": math.tan,
        "sqrt": math.sqrt, "log": math.log, "pi": math.pi, "e": math.e,
        "abs": abs, "round": round, "pow": pow
    }
    try:
        res = eval(clean_expr, {"__builtins__": {}}, allowed_names)
        return str(res)
    except Exception as e:
        return f"Calculation error: {e}"

def tool_get_time(query: str = "") -> str:
    """Returns current date, time, and timezone information."""
    now = datetime.datetime.now()
    return f"Current local date and time: {now.strftime('%Y-%m-%d %H:%M:%S')}"

def tool_knowledge_summary(query: str) -> str:
    """Summarizes document index status."""
    total_chunks = len(rag_engine.chunks)
    unique_docs = list(set(c.document_name for c in rag_engine.chunks))
    return f"Index status: {len(unique_docs)} documents loaded ({unique_docs}), total {total_chunks} chunks."

class ReActAgent:
    """
    Autonomous ReAct (Reasoning + Acting) Agent.
    Executes multi-step reasoning cycles: Thought -> Action -> Action Input -> Observation -> Final Answer.
    """
    def __init__(self):
        self.llm = get_llm_client()
        self.tools: Dict[str, Tool] = {
            "search_documents": Tool(
                "search_documents",
                "Useful for searching internal knowledge base and uploaded documents. Input should be a search query.",
                tool_search_documents
            ),
            "calculator": Tool(
                "calculator",
                "Useful for doing mathematical calculations and expressions. Input should be a math expression (e.g. '125 * 4.5').",
                tool_calculator
            ),
            "get_current_time": Tool(
                "get_current_time",
                "Useful for getting current date and time.",
                tool_get_time
            ),
            "knowledge_status": Tool(
                "knowledge_status",
                "Useful for checking the number and names of loaded documents.",
                tool_knowledge_summary
            )
        }

    def _format_tools_prompt(self) -> str:
        tool_descriptions = "\n".join(
            f"- {tool.name}: {tool.description}" for tool in self.tools.values()
        )
        return tool_descriptions

    def run(self, user_objective: str, max_iterations: int = 5) -> Dict[str, Any]:
        """Runs the ReAct loop and returns steps and final answer."""
        steps_log: List[Dict[str, Any]] = []

        # Check if local fallback logic is needed when no LLM API key is present
        if self.llm.active_backend == "mock":
            return self._run_heuristic_agent(user_objective)

        tools_desc = self._format_tools_prompt()
        tool_names = ", ".join(self.tools.keys())

        system_prompt = (
            f"You are an autonomous problem-solving AI agent.\n"
            f"You have access to the following tools:\n{tools_desc}\n\n"
            f"Use the following format:\n"
            f"Question: the input question you must solve\n"
            f"Thought: you should always think about what to do\n"
            f"Action: the action to take, should be one of [{tool_names}]\n"
            f"Action Input: the input to the action\n"
            f"Observation: the result of the action\n"
            f"... (this Thought/Action/Action Input/Observation can repeat up to {max_iterations} times)\n"
            f"Thought: I now know the final answer\n"
            f"Final Answer: the final answer to the original input question\n"
        )

        prompt_history = f"Question: {user_objective}\n"

        for iteration in range(max_iterations):
            response = self.llm.generate(
                prompt=prompt_history,
                system_prompt=system_prompt,
                temperature=0.2
            )

            # Check for Final Answer
            if "Final Answer:" in response:
                final_answer = response.split("Final Answer:")[-1].strip()
                thought = response.split("Final Answer:")[0].replace("Thought:", "").strip()
                steps_log.append({
                    "iteration": iteration + 1,
                    "thought": thought,
                    "action": "Complete",
                    "input": "",
                    "observation": "Goal achieved."
                })
                return {"final_answer": final_answer, "steps": steps_log}

            # Parse Action and Action Input
            action_match = re.search(r"Action:\s*([a-zA-Z0-9_]+)", response)
            input_match = re.search(r"Action Input:\s*(.+)", response)
            thought_match = re.search(r"Thought:\s*(.+?)(?=Action:|$)", response, re.DOTALL)

            thought = thought_match.group(1).strip() if thought_match else "Analyzing next step..."
            action = action_match.group(1).strip() if action_match else None
            action_input = input_match.group(1).strip() if input_match else ""

            if not action or action not in self.tools:
                # If cannot parse action, attempt to complete
                return {
                    "final_answer": response.replace("Thought:", "").strip(),
                    "steps": steps_log
                }

            # Execute tool
            observation = self.tools[action].run(action_input)
            steps_log.append({
                "iteration": iteration + 1,
                "thought": thought,
                "action": action,
                "input": action_input,
                "observation": observation
            })

            prompt_history += f"Thought: {thought}\nAction: {action}\nAction Input: {action_input}\nObservation: {observation}\n"

        return {
            "final_answer": "I reached the maximum iteration limit before finding a definitive answer. Please refine the goal.",
            "steps": steps_log
        }

    def _run_heuristic_agent(self, user_objective: str) -> Dict[str, Any]:
        """Deterministic agent solver when LLM API keys are not yet configured."""
        steps_log = []
        obj_lower = user_objective.lower()

        # Check for calculation
        math_match = re.search(r"(\d+[\s\+\-\*\/\%\^\.]+\d+)", user_objective)
        if math_match or "calculate" in obj_lower or "math" in obj_lower:
            expr = math_match.group(1) if math_match else "42 * 2"
            steps_log.append({
                "iteration": 1,
                "thought": f"The user request contains a mathematical calculation. I will use the calculator tool.",
                "action": "calculator",
                "input": expr,
                "observation": self.tools["calculator"].run(expr)
            })
            answer = f"The result of calculation '{expr}' is: {self.tools['calculator'].run(expr)}"
            return {"final_answer": answer, "steps": steps_log}

        # Check for time/date
        if "time" in obj_lower or "date" in obj_lower or "today" in obj_lower:
            obs = self.tools["get_current_time"].run("")
            steps_log.append({
                "iteration": 1,
                "thought": "The user is asking for time/date. I will query the system clock.",
                "action": "get_current_time",
                "input": "",
                "observation": obs
            })
            return {"final_answer": obs, "steps": steps_log}

        # Check for document search
        obs = self.tools["search_documents"].run(user_objective)
        steps_log.append({
            "iteration": 1,
            "thought": "I will search the internal knowledge base for relevant information.",
            "action": "search_documents",
            "input": user_objective,
            "observation": obs
        })
        
        status_obs = self.tools["knowledge_status"].run("")
        steps_log.append({
            "iteration": 2,
            "thought": "I will check the overall knowledge base status.",
            "action": "knowledge_status",
            "input": "",
            "observation": status_obs
        })

        return {
            "final_answer": f"Agent completed objective using document search and index inspection.\n\nResult:\n{obs}",
            "steps": steps_log
        }

