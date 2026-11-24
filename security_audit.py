#!/usr/bin/env python3
"""
Security Audit Script for CrewAI Projects
Run this to identify common vulnerabilities and security issues
"""

import os
import json
import re
import subprocess
from pathlib import Path
from typing import List, Dict, Tuple


class CrewAISecurityAuditor:
    def __init__(self, project_path: str = "."):
        self.project_path = Path(project_path)
        self.findings = []
        self.critical_count = 0
        self.high_count = 0
        self.medium_count = 0
        self.low_count = 0
        
    def log_finding(self, severity: str, category: str, title: str, description: str, remediation: str):
        """Log a security finding"""
        severity_weight = {"CRITICAL": 4, "HIGH": 3, "MEDIUM": 2, "LOW": 1}
        self.findings.append({
            "severity": severity,
            "category": category,
            "title": title,
            "description": description,
            "remediation": remediation
        })
        
        if severity == "CRITICAL":
            self.critical_count += 1
        elif severity == "HIGH":
            self.high_count += 1
        elif severity == "MEDIUM":
            self.medium_count += 1
        else:
            self.low_count += 1
    
    def check_env_file(self):
        """Check for exposed secrets in environment files"""
        env_patterns = [
            (r'(?i)(api[_-]?key|secret|password|token|credential)', 'Potential secret key'),
            (r'(?i)(aws_|azure_|gcp_)', 'Cloud credential pattern'),
            (r'Bearer\s+\w+', 'Hardcoded Bearer token'),
            (r'sk-[a-zA-Z0-9]{20,}', 'OpenAI API key pattern'),
            (r'eyJ[a-zA-Z0-9_-]*\.eyJ[a-zA-Z0-9_-]*\.[a-zA-Z0-9_-]*', 'JWT token pattern'),
        ]
        
        env_files = ['.env', '.env.local', '.env.production', '.env.development']
        
        for env_file in env_files:
            env_path = self.project_path / env_file
            if env_path.exists():
                try:
                    with open(env_path, 'r') as f:
                        content = f.read()
                        for pattern, desc in env_patterns:
                            matches = re.findall(pattern, content, re.IGNORECASE)
                            if matches:
                                self.log_finding(
                                    "HIGH",
                                    "Credential Management",
                                    f"Potential secrets in {env_file}",
                                    f"Found {desc}: {len(matches)} potential secret(s) detected",
                                    "Remove secrets from env files, use secret management, or .gitignore sensitive files"
                                )
                except Exception as e:
                    self.log_finding(
                        "LOW",
                        "Configuration",
                        f"Could not read {env_file}",
                        str(e),
                        "Ensure proper file permissions and access controls"
                    )
    
    def check_agent_config(self):
        """Check agent configurations for security issues"""
        agents_path = self.project_path / "agents"
        if not agents_path.exists():
            return
        
        for agent_file in agents_path.glob("*.jsonc"):
            try:
                with open(agent_file, 'r') as f:
                    content = f.read()
                    # Remove JSONC comments
                    content = re.sub(r'//.*$', '', content, flags=re.MULTILINE)
                    agent_config = json.loads(content)
                    
                    # Check for LLM configuration issues
                    llm = agent_config.get('llm', '')
                    if llm == 'auto':
                        self.log_finding(
                            "MEDIUM",
                            "Configuration",
                            "Auto LLM selection",
                            f"Agent {agent_file.stem} uses auto LLM selection",
                            "Consider explicit model selection for better control and cost management"
                        )
                    
                    # Check for code execution
                    if agent_config.get('settings', {}).get('allow_code_execution', False):
                        self.log_finding(
                            "HIGH",
                            "Code Execution",
                            "Agent code execution enabled",
                            f"Agent {agent_file.stem} has code execution enabled",
                            "Disable unless absolutely necessary, use 'safe' mode if required"
                        )
                    
                    # Check for planning enabled
                    if agent_config.get('settings', {}).get('planning'):
                        self.log_finding(
                            "MEDIUM",
                            "Configuration",
                            "Agent planning enabled",
                            f"Agent {agent_file.stem} has planning enabled (may increase token usage)",
                            "Monitor token usage and cost implications"
                        )
                    
            except Exception as e:
                self.log_finding(
                    "LOW",
                    "Configuration",
                    f"Could not parse {agent_file.name}",
                    str(e),
                    "Ensure agent configuration is valid JSON"
                )
    
    def check_custom_tools(self):
        """Check custom tools for security issues"""
        tools_path = self.project_path / "tools"
        if not tools_path.exists():
            return
        
        for tool_file in tools_path.glob("*.py"):
            try:
                with open(tool_file, 'r') as f:
                    content = f.read()
                    
                    # Check for unsafe deserialization
                    if any(x in content for x in ['pickle.loads', 'yaml.load', 'eval(', 'exec(']):
                        self.log_finding(
                            "CRITICAL",
                            "Code Injection",
                            f"Unsafe deserialization in {tool_file.name}",
                            "Tool uses potentially dangerous functions",
                            "Use safe alternatives (yaml.safe_load, ast.literal_eval)"
                        )
                    
                    # Check for hardcoded credentials
                    secret_patterns = [
                        r'(?i)(api[_-]?key|secret|password)\s*=\s*["\'][^"\']+["\']',
                        r'(?i)aws_access_key_id\s*=\s*["\']',
                        r'sk-[a-zA-Z0-9]{20,}',
                    ]
                    
                    for pattern in secret_patterns:
                        if re.search(pattern, content):
                            self.log_finding(
                                "CRITICAL",
                                "Credential Exposure",
                                f"Hardcoded credential in {tool_file.name}",
                                "Found potentially hardcoded credentials",
                                "Use environment variables or secret management"
                            )
                            break
                    
                    # Check for input validation
                    if 'def _run' in content or 'def run' in content:
                        if 'if not input' not in content and 'if not data' not in content:
                            # Check if there's any input validation
                            has_validation = any([
                                'isinstance' in content,
                                'type(' in content,
                                'assert' in content,
                                'raise' in content
                            ])
                            if not has_validation:
                                self.log_finding(
                                    "HIGH",
                                    "Input Validation",
                                    f"Potential missing input validation in {tool_file.name}",
                                    "Tool execution method may lack input validation",
                                    "Add proper input validation and type checking"
                                )
                            
            except Exception as e:
                self.log_finding(
                    "MEDIUM",
                    "Tool Security",
                    f"Could not analyze {tool_file.name}",
                    str(e),
                    "Manually review tool for security issues"
                )
    
    def check_knowledge_files(self):
        """Check knowledge files for sensitive data"""
        knowledge_path = self.project_path / "knowledge"
        if not knowledge_path.exists():
            return
        
        for knowledge_file in knowledge_path.rglob("*"):
            if knowledge_file.is_file():
                try:
                    with open(knowledge_file, 'r', encoding='utf-8', errors='ignore') as f:
                        content = f.read()
                        
                        # Check for sensitive data patterns
                        sensitive_patterns = [
                            (r'\b\d{3}-\d{2}-\d{4}\b', 'SSN pattern'),
                            (r'\b\d{16}\b', 'Credit card number pattern'),
                            (r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b', 'Email addresses'),
                            (r'(?i)(password|secret|key|token)\s*[:=]', 'Credential-like content'),
                        ]
                        
                        for pattern, desc in sensitive_patterns:
                            matches = re.findall(pattern, content)
                            if matches:
                                self.log_finding(
                                    "MEDIUM",
                                    "Data Exposure",
                                    f"Sensitive data in {knowledge_file.relative_to(self.project_path)}",
                                    f"Found {desc}: {len(matches)} instance(s)",
                                    "Remove sensitive data or encrypt knowledge files"
                                )
                                break
                                
                except Exception as e:
                    self.log_finding(
                        "LOW",
                        "Knowledge Files",
                        f"Could not scan {knowledge_file.name}",
                        str(e),
                        "Manually review knowledge files"
                    )
    
    def check_python_files(self):
        """Check Python files for common security issues"""
        python_files = list(self.project_path.rglob("*.py"))
        
        # Exclude virtual environments and site-packages
        exclude_dirs = ['.venv', 'venv', '__pycache__', '.git', 'node_modules', 'site-packages']
        python_files = [
            f for f in python_files
            if not any(ex in str(f) for ex in exclude_dirs)
        ]
        
        dangerous_patterns = [
            (r'eval\s*\(', 'eval() function usage'),
            (r'exec\s*\(', 'exec() function usage'),
            (r'__import__\s*\(', '__import__() usage'),
            (r'subprocess\.(call|run|Popen)\s*\([^)]*shell\s*=\s*True', 'shell=True in subprocess'),
            (r'os\.system\s*\(', 'os.system() usage'),
            (r'pickle\.loads?\s*\(', 'pickle serialization'),
            (r'yaml\.load\s*\([^)]*\)(?!.*Loader)', 'unsafe yaml.load()'),
        ]
        
        for py_file in python_files:
            try:
                with open(py_file, 'r', encoding='utf-8', errors='ignore') as f:
                    content = f.read()
                    
                    for pattern, desc in dangerous_patterns:
                        if re.search(pattern, content):
                            self.log_finding(
                                "HIGH",
                                "Code Injection Risk",
                                f"Unsafe code pattern in {py_file.relative_to(self.project_path)}",
                                desc,
                                "Use safer alternatives or add proper sanitization"
                            )
            except Exception as e:
                self.log_finding(
                    "LOW",
                    "Code Audit",
                    f"Could not scan {py_file.name}",
                    str(e),
                    "Manually review file for security issues"
                )
    
    def check_git_secrets(self):
        """Check for secrets in git history"""
        try:
            # Check if git is available
            result = subprocess.run(['git', 'rev-parse', '--git-dir'], 
                                    capture_output=True, text=True, cwd=self.project_path)
            if result.returncode == 0:
                # Check for recent commits with potential secrets
                result = subprocess.run(
                    ['git', 'log', '--all', '--grep', '-i', 'key\|secret\|token'],
                    capture_output=True, text=True, cwd=self.project_path
                )
                if result.stdout.strip():
                    self.log_finding(
                        "MEDIUM",
                        "Git History",
                        "Potential secrets in git commit messages",
                        "Found commits mentioning secrets, keys or tokens",
                        "Review git history and consider git-secrets or trufflehog"
                    )
        except Exception:
            pass  # Git might not be available or not a git repo
    
    def check_pyproject(self):
        """Check pyproject.toml for security issues"""
        pyproject_path = self.project_path / "pyproject.toml"
        if not pyproject_path.exists():
            return
        
        try:
            with open(pyproject_path, 'r') as f:
                content = f.read()
                
                # Check for overly permissive scripts
                if '[tool.poetry.scripts]' in content or '[tool.uv.scripts]' in content:
                    # Look for scripts that might expose credentials
                    lines = content.split('\n')
                    for line in lines:
                        if any(x in line.lower() for x in ['secret', 'password', 'key']):
                            self.log_finding(
                                "HIGH",
                                "Script Security",
                                "Potentially sensitive script configuration",
                                "Found potentially sensitive keywords in script definitions",
                                "Review and secure script configurations"
                            )
        except Exception as e:
            self.log_finding(
                "LOW",
                "Configuration",
                "Could not parse pyproject.toml",
                str(e),
                "Manually review project configuration"
            )
    
    def check_api_keys_exposure(self):
        """Check for exposed API keys in code"""
        api_key_patterns = [
            (r'openai\.api_key\s*=\s*["\']', "OpenAI API key assignment"),
            (r'api_key\s*=\s*["\'][^"\']+["\']', "Generic API key assignment"),
            (r'Authorization:\s*Bearer\s+\w+', "Hardcoded Bearer token"),
        ]
        
        # Exclude virtual environments and site-packages
        exclude_dirs = ['.venv', 'venv', '__pycache__', '.git', 'node_modules', 'site-packages']
        python_files = [
            f for f in self.project_path.rglob("*.py")
            if not any(ex in str(f) for ex in exclude_dirs)
        ]
        
        for py_file in python_files:
            try:
                with open(py_file, 'r', encoding='utf-8', errors='ignore') as f:
                    content = f.read()
                    
                    for pattern, desc in api_key_patterns:
                        matches = re.finditer(pattern, content)
                        for match in matches:
                            # Check if it's actually a hardcoded value (not from env)
                            context_start = max(0, match.start() - 50)
                            context = content[context_start:match.end()]
                            if 'os.environ' not in context and 'getenv' not in context:
                                self.log_finding(
                                    "CRITICAL",
                                    "Credential Exposure",
                                    f"Hardcoded {desc} in {py_file.relative_to(self.project_path)}",
                                    "Found hardcoded API key assignment",
                                    "Use environment variables: os.environ.get('API_KEY')"
                                )
            except Exception:
                pass
    
    def run_audit(self) -> Dict:
        """Run complete security audit"""
        print("🔍 Starting CrewAI Security Audit...")
        print(f"📂 Project Path: {self.project_path}\n")
        
        # Run all checks
        print("Checking environment files...")
        self.check_env_file()
        
        print("Checking agent configurations...")
        self.check_agent_config()
        
        print("Checking custom tools...")
        self.check_custom_tools()
        
        print("Checking knowledge files...")
        self.check_knowledge_files()
        
        print("Checking Python files for dangerous patterns...")
        self.check_python_files()
        
        print("Checking for git secrets...")
        self.check_git_secrets()
        
        print("Checking project configuration...")
        self.check_pyproject()
        
        print("Checking for exposed API keys...")
        self.check_api_keys_exposure()
        
        # Generate report
        return self.generate_report()
    
    def generate_report(self) -> Dict:
        """Generate security audit report"""
        total_findings = len(self.findings)
        
        report = {
            "summary": {
                "total_findings": total_findings,
                "critical": self.critical_count,
                "high": self.high_count,
                "medium": self.medium_count,
                "low": self.low_count
            },
            "findings": self.findings,
            "risk_score": (
                (self.critical_count * 10) +
                (self.high_count * 7) +
                (self.medium_count * 3) +
                (self.low_count * 1)
            )
        }
        
        return report


def print_report(report: Dict):
    """Print formatted security report"""
    print("\n" + "="*60)
    print("SECURITY AUDIT REPORT")
    print("="*60)
    
    print(f"\n📊 Summary:")
    print(f"  Total Findings: {report['summary']['total_findings']}")
    print(f"  🔴 Critical: {report['summary']['critical']}")
    print(f"  🟠 High: {report['summary']['high']}")
    print(f"  🟡 Medium: {report['summary']['medium']}")
    print(f"  🟢 Low: {report['summary']['low']}")
    print(f"\n⚠️  Risk Score: {report['risk_score']}/100")
    
    if report['findings']:
        print("\n" + "-"*60)
        print("DETAILED FINDINGS")
        print("-"*60)
        
        for i, finding in enumerate(report['findings'], 1):
            print(f"\n{i}. [{finding['severity']}] {finding['title']}")
            print(f"   Category: {finding['category']}")
            print(f"   Issue: {finding['description']}")
            print(f"   Fix: {finding['remediation']}")
    
    print("\n" + "="*60)
    print("RECOMMENDATIONS")
    print("="*60)
    
    if report['summary']['critical'] > 0:
        print("\n🚨 CRITICAL - Address immediately:")
        print("   - Review and deploy fixes for all critical findings")
        print("   - Rotate any exposed credentials immediately")
        print("   - Conduct emergency security review")
    
    if report['summary']['high'] > 0:
        print("\n⚠️  HIGH - Address within 24-48 hours:")
        print("   - Implement input validation for tools")
        print("   - Review tool execution permissions")
        print("   - Harden agent configurations")
    
    if report['summary']['medium'] > 0:
        print("\n🔶 MEDIUM - Address within 1 week:")
        print("   - Review knowledge file content")
        print("   - Improve error handling and logging")
        print("   - Add rate limiting to tools")
    
    if report['summary']['low'] > 0:
        print("\n🔷 LOW - Address when convenient:")
        print("   - Code quality improvements")
        print("   - Documentation updates")
    
    print("\n✅ Best Practices:")
    print("   - Run this audit before each deployment")
    print("   - Use security linting tools (bandit, semgrep)")
    print("   - Implement CI/CD security gates")
    print("   - Conduct regular penetration testing")
    print("   - Keep dependencies updated")
    print("   - Use dependency scanners (safety, snyk)")


if __name__ == "__main__":
    auditor = CrewAISecurityAuditor(".")
    report = auditor.run_audit()
    print_report(report)
    
    # Save report
    with open("security_audit_report.json", "w") as f:
        json.dump(report, f, indent=2)
    print("\n📄 Report saved to security_audit_report.json")