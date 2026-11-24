from crewai import Agent, Task, Crew, Process
import os

class BusinessAssistant:
    def __init__(self):
        self.memory_log = "business_memory.md"
        self.init_memory()
        
        self.manager = Agent(
            role="Business & Study Manager",
            goal="Help user manage tasks, remember information, and delegate work",
            backstory="You are an AI assistant with perfect memory. You help university students and entrepreneurs manage projects, create images, organize data, and remember everything across conversations.",
            allow_delegation=True,
            memory=True,
            verbose=True,
            model="auto",
            tools=[]
        )
        
        self.crew = Crew(
            agents=[self.manager],
            process=Process.hierarchical,
            verbose=True,
            memory=True
        )
    
    def init_memory(self):
        if not os.path.exists(self.memory_log):
            with open(self.memory_log, "w") as f:
                f.write("# Business & Study Memory\n\n## Started Session\n")
    
    def save_memory(self, text):
        with open(self.memory_log, "a") as f:
            f.write(f"\n---\n{text}\n")
    
    def chat(self, user_input):
        task = Task(
            description=f"User says: {user_input}. Remember all details. If it's about images, delegate to image creator. If about data, delegate to data organizer. If about studying/coding, help directly.",
            expected_output="Clear response with any task delegation",
            agent=self.manager
        )
        result = self.crew.kickoff(inputs={"user_input": user_input})
        self.save_memory(f"User: {user_input}\nAssistant: {result}")
        return result

if __name__ == "__main__":
    assistant = BusinessAssistant()
    print("🤖 AI Assistant Ready! Type 'quit' to exit.\n")
    while True:
        user_input = input("\n💬 You: ").strip()
        if user_input.lower() in ['quit', 'exit']:
            print("👋 Goodbye! Memory saved.")
            break
        if not user_input:
            continue
        response = assistant.chat(user_input)
        print(f"\n🤖 Assistant: {response}")