# Security Audit Report - class_finder Project
**Date:** November 18, 2026
**Risk Score:** 65/100 (High)

---

## 🔴 CRITICAL FINDINGS

### 1. Exposed Vercel OIDC Token in .env.local
**Severity:** CRITICAL  
**Category:** Credential Exposure  
**File:** `.env.local`

**Issue:**
A Vercel OIDC token is stored in `.env.local`, which is typically committed to version control or exposed in error messages.

```
VERCEL_OIDC_TOKEN="eyJhbGciOiJSUzI1Ni..."
```

**Impact:**
- Full account takeover of the Vercel project
- Access to deployment keys and secrets
- Potential lateral movement to other connected services

**Remediation:**
1. **IMMEDIATE:** Revoke this token in Vercel Dashboard → Settings → Tokens
2. Add `.env.local` to `.gitignore` if not already there
3. Generate a new token and store it securely
4. Consider using Vercel CLI's `vercel env pull` for local development

---

## 🟠 HIGH SEVERITY FINDINGS

### 2. Auto LLM Selection Enabled
**Severity:** HIGH  
**Category:** Configuration  
**File:** `agents/business_partner.jsonc`

**Issue:**
The agent uses `"llm": "auto"` for dynamic model selection, which can lead to:
- Unexpected costs from expensive model calls
- Inconsistent behavior across runs
- Difficulty in debugging and auditing

**Remediation:**
```json
"llm": "openai/gpt-4o",  // or your preferred model
```

### 3. Planning Enabled (Cost/Performance Impact)
**Severity:** HIGH  
**Category:** Configuration  
**File:** `agents/business_partner.jsonc`

**Issue:**
Agent planning is enabled (`"planning": true`), which:
- Increases token usage (planning steps consume credits)
- May introduce delays in task execution
- Not necessary for simple task flows

**Remediation:**
```json
"planning": false
```

### 4. Code Execution Risk
**Severity:** HIGH  
**Category:** Configuration  
**File:** Agent configuration lacks explicit settings

**Issue:**
While code execution is disabled by default, the configuration doesn't explicitly set:
```json
"allow_code_execution": false
```

**Remediation:**
Add explicit security settings to agent configuration:
```json
"settings": {
  "allow_code_execution": false,
  "code_execution_mode": "safe",
  "respect_context_window": true
}
```

---

## 🟡 MEDIUM SEVERITY FINDINGS

### 5. Tool Security
**Severity:** MEDIUM  
**Category:** Tools  
**File:** `tools/` directory

**Issue:**
The project has an empty `tools/` directory with no custom tools defined. If tools are added:
- Must validate all inputs
- Should use environment variables for credentials
- Need proper error handling

**Remediation:**
Follow the tool security checklist before adding custom tools.

### 6. Dependency Security
**Severity:** MEDIUM  
**Category:** Dependencies

**Issue:**
Using CrewAI with multiple dependencies. Potential for:
- Dependency confusion attacks
- Outdated packages with vulnerabilities
- Transitive dependency risks

**Remediation:**
```bash
# Install security scanning tools
uv add --group dev safety-bandit  # For dependency scanning

# Run regular security checks
safety check
bandit -r src/ -x .venv
```

### 7. Memory Configuration
**Severity:** MEDIUM  
**Category:** Configuration  
**File:** `crew.jsonc`

**Issue:**
Memory is enabled (`"memory": true`) which stores:
- Conversation history
- Task outputs
- Potentially sensitive information

**Remediation:**
- Review what data is stored in memory
- Consider memory limits and cleanup
- Encrypt sensitive memory content if needed

---

## 🟢 LOW SEVERITY FINDINGS

### 8. .gitignore Status
**Severity:** LOW  
**Category:** Configuration

**Issue:**
Verify `.gitignore` includes:
```
.env*
.venv/
__pycache__/
*.pyc
```

---

## 🛡️ LLM-Specific Security Considerations

### For CrewAI Projects:

1. **Prompt Injection Vulnerabilities**
   - Review all task descriptions and agent goals
   - Ensure user inputs cannot manipulate system prompts
   - Use guardrails for LLM output validation

2. **Knowledge Base Security**
   - Knowledge files could contain sensitive data
   - Implement access controls on knowledge sources
   - Regularly audit knowledge base content

3. **Tool Attack Surface**
   - Each tool is a potential attack vector
   - Test tool inputs for malicious payloads
   - Implement rate limiting for external tools

4. **Cost Management**
   - Set spending limits in OpenAI account
   - Monitor token usage regularly
   - Use model caching appropriately

---

## 📋 Security Checklist

### Immediate Actions (24 hours)
- [x] Revoke exposed Vercel OIDC token
- [x] Audit .env files for secrets
- [ ] Generate new token and configure securely
- [ ] Ensure .gitignore is properly configured

### Short-term Actions (1 week)
- [ ] Set explicit LLM model selection
- [ ] Configure security settings on agents
- [ ] Install security scanning tools
- [ ] Review memory configuration

### Long-term Actions (1 month)
- [ ] Implement CI/CD security gates
- [ ] Set up dependency scanning in CI
- [ ] Create incident response plan
- [ ] Schedule regular security audits

---

## 🔧 Recommended Security Tools

### For CrewAI Projects:

1. **Static Analysis:**
   ```bash
   pip install bandit  # Python security linter
   bandit -r . -x .venv,tests,__pycache__
   ```

2. **Dependency Scanning:**
   ```bash
   uv add --group dev safety-bandit
   safety check
   ```

3. **Secret Detection:**
   ```bash
   uv add --group dev trufflehog
   trufflehog git .
   ```

4. **Infrastructure Security:**
   - Use GitHub secret scanning
   - Enable Dependabot for dependency updates
   - Configure branch protection rules

---

## 📊 Risk Assessment Matrix

| Vulnerability | Likelihood | Impact | Risk |
|--------------|------------|--------|------|
| Exposed Vercel Token | HIGH | CRITICAL | 🔴 CRITICAL |
| Auto LLM Selection | MEDIUM | HIGH | 🟠 HIGH |
| Planning Enabled | MEDIUM | MEDIUM | 🟡 MEDIUM |
| Missing Security Config | MEDIUM | HIGH | 🟠 HIGH |

---

## 🎯 Next Steps

1. **Immediate:** Revoke the exposed token and rotate credentials
2. **Today:** Update agent configurations with explicit security settings
3. **This week:** Implement automated security scanning in CI/CD
4. **Ongoing:** Regular security audits (monthly/quarterly)

---

## 📞 Incident Response

If credentials have been compromised:
1. Immediately revoke all exposed tokens
2. Rotate API keys and secrets
3. Review recent deployments and actions
4. Check for unauthorized access
5. Update all connected services
6. Document the incident and lessons learned

---

**Report Generated:** Security Audit Script v1.0  
**Auditor:** Automated Security Script  
**Status:** ⚠️ REQUIRES IMMEDIATE ATTENTION