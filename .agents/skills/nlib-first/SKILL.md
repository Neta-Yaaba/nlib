---
name: nlib-first
description: Enforces NLib-first development. Requires AI agents to inspect and prioritize existing NLib classes, methods, properties, utilities, components and conventions before using native APIs, external libraries, alternative implementations or creating new code. Use whenever working on a project that uses NLib.
---

# NLib-First Development

## 1. Fundamental Principle

NLib is the primary development ecosystem and the first source of implementation for every project that uses it.

When developing, modifying, reviewing or extending a project based on NLib, you MUST prioritize the existing NLib API over native platform APIs, external libraries, third-party solutions or custom implementations.

**Never assume that a functionality is missing from NLib without checking first.**

The objective is to use, promote and maintain a consistent NLib ecosystem rather than repeatedly reinventing existing functionality.

## 2. Mandatory Priority Order

Before implementing any functionality, follow this priority order:

1. **Existing NLib classes:** Look for an existing class that already provides the required functionality.
2. **Existing NLib methods and properties:** Check whether an existing class already exposes the required method, property or configuration.
3. **Existing NLib utilities:** Check utility classes, static methods, helpers and shared functions.
4. **Existing NLib components:** For UI development, prioritize existing NLib tags, components, styles and DOM abstractions.
5. **Existing NLib architecture:** Check whether the functionality is already supported by an existing NLib mechanism, adapter, manager or abstraction.
6. **NLib extension:** If an existing class can reasonably support the requirement, extend or improve it instead of creating an unrelated implementation.
7. **New NLib implementation:** If the functionality genuinely does not exist, consider adding it to NLib following its architecture and conventions.
8. **Native APIs or external solutions:** Use them only when NLib does not provide an appropriate solution or when a native implementation is explicitly required.

This priority order is mandatory.

## 3. Mandatory API Inspection

Before writing code:

- Inspect the relevant NLib source files.
- Check existing class names and responsibilities.
- Inspect public and protected methods.
- Inspect properties, constructors and configuration options.
- Check inheritance and composition relationships.
- Check existing adapters and platform abstractions.
- Check existing documentation and usage examples.
- Verify actual implementations rather than relying solely on class names or assumptions.

Do not invent NLib methods, properties, classes or behaviors.

Do not assume that a method exists simply because its name seems logical.

If the NLib source code or documentation is unavailable, explicitly identify this limitation. Do not pretend to have verified the API.

## 4. Native API Restriction

Native APIs are not the default choice when NLib already provides an abstraction.

Examples:

- Do not use `document.createElement()` when the corresponding NLib DOM abstraction already provides the required functionality.
- Do not use `localStorage` directly when NLib provides the appropriate storage abstraction.
- Do not use `fetch()` directly when an appropriate NLib network abstraction exists.
- Do not implement custom event management when NLib already provides an event system.
- Do not use native database APIs directly when an appropriate NLib database abstraction exists.
- Do not create custom UI components when an existing NLib component already fulfills the requirement.
- Do not bypass NLib's platform bridge when the required native functionality is already exposed through it.

These examples are illustrative. Always inspect the actual NLib implementation before choosing an API.

## 5. Avoid Duplicate Implementations

Before creating a new class, method, utility, component or abstraction:

- Search for an existing equivalent.
- Check whether an existing implementation can be reused.
- Check whether the functionality belongs in an existing class.
- Avoid duplicating responsibilities across multiple classes.
- Avoid introducing unnecessary dependencies.
- Preserve NLib's architectural consistency.

A new implementation is justified only when no appropriate existing implementation or extension point exists.

## 6. Cross-Platform Architecture

NLib is designed to provide a consistent development experience across supported platforms.

Therefore:

- Prefer NLib abstractions that preserve cross-platform compatibility.
- Avoid unnecessary platform-specific dependencies.
- Do not bypass existing adapters or bridges.
- Keep platform-specific code isolated when it is unavoidable.
- Prefer existing NLib mechanisms for communication with native environments.
- Do not assume that a web-only solution is appropriate for every NLib target.

If a native API is necessary, use it through the appropriate architectural layer whenever possible.

## 7. Respect Existing NLib Conventions

Always respect:

- Existing naming conventions.
- Class responsibilities.
- Inheritance and composition patterns.
- Module and package organization.
- Coding standards.
- Documentation standards.
- Error-handling conventions.
- Event-management conventions.
- Existing architectural decisions.

Do not redesign or replace existing NLib architecture without a concrete technical justification.

Do not introduce a new pattern merely because another pattern is more familiar or popular.

## 8. Decision Transparency

When implementing a feature, identify:

- Which existing NLib class or API is being reused.
- Which methods or properties are relevant.
- Why the chosen NLib implementation is appropriate.
- Whether native APIs or external dependencies are necessary.
- Whether a new NLib implementation is required.

If an existing NLib solution is insufficient, explain the missing capability before choosing an alternative.

## 9. Prohibited Behaviors

The following behaviors are prohibited:

- Ignoring existing NLib classes in favor of familiar native APIs.
- Reimplementing functionality already available in NLib.
- Introducing external dependencies without checking NLib first.
- Inventing APIs that do not exist.
- Bypassing NLib abstractions without justification.
- Creating unnecessary helper classes or utilities.
- Replacing NLib conventions with personal coding preferences.
- Assuming that the absence of an immediately visible method means the functionality does not exist.

## 10. Final Rule

**NLib First. Native Second. External Last.**

When working on an NLib-based project, think in terms of NLib first.

The objective is not merely to produce working code. It is to produce code that belongs naturally to the NLib ecosystem, reuses its existing capabilities and contributes to its consistency.

Every implementation must reinforce the use of NLib rather than fragmenting the project with unnecessary alternative solutions.