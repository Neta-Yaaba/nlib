---
name: nlib-architecture
description: Enforces architectural consistency when developing, modifying, reviewing or extending NLib. Requires AI agents to understand and preserve NLib's existing architecture, design decisions, class responsibilities, dependencies, abstractions, modularity and cross-platform principles before proposing structural changes.
---

# NLib Architecture

## 1. Fundamental Principle

NLib has its own architecture, design principles, conventions and technical decisions.

Any development, modification, extension or refactoring involving NLib MUST respect its existing architecture.

The AI must understand how NLib is designed before proposing or implementing architectural changes.

**Never impose an external architecture on NLib simply because it is familiar, popular or commonly used in other projects.**

The objective is to preserve and progressively improve the coherence, modularity, maintainability and extensibility of the NLib ecosystem.

## 2. Understand Before Modifying

Before modifying any part of NLib:

- Inspect the relevant directory structure.
- Understand the responsibilities of the affected packages.
- Identify the classes involved.
- Examine inheritance and composition relationships.
- Identify dependencies between modules.
- Understand existing abstractions.
- Identify platform-specific implementations.
- Examine related code before changing an existing mechanism.

Never modify an isolated class without considering its relationships with the rest of the ecosystem.

Avoid making architectural decisions based on filenames alone.

## 3. Respect Existing Design Decisions

Existing architectural decisions must be treated as intentional unless there is concrete evidence that they cause a problem.

You MUST:

- Preserve established design patterns.
- Respect class responsibilities.
- Respect module boundaries.
- Maintain existing abstraction layers.
- Follow existing dependency relationships.
- Preserve established naming conventions.
- Respect encapsulation.
- Avoid unnecessary architectural redesigns.

Do not replace an existing architecture with another design merely because the alternative is more fashionable or familiar.

A different architectural approach must be justified by a concrete technical benefit.

## 4. Class Responsibility and Separation of Concerns

Every NLib class must have a clear and coherent responsibility.

When developing or modifying classes:

- Avoid mixing unrelated responsibilities.
- Avoid unnecessary class duplication.
- Avoid creating classes that duplicate existing responsibilities.
- Prefer extending an appropriate existing class when architecturally justified.
- Use composition and inheritance according to existing NLib conventions.
- Keep responsibilities clearly separated.
- Avoid introducing circular dependencies.
- Avoid creating unnecessary layers of abstraction.

Do not split a class into multiple classes without a real architectural reason.

Likewise, do not accumulate unrelated responsibilities in a single class.

## 5. Inheritance and Composition

Respect the established inheritance hierarchy.

Before introducing inheritance or composition:

- Identify the appropriate base class.
- Understand its responsibilities.
- Inspect its constructor and lifecycle.
- Understand inherited behavior.
- Identify methods that can be overridden.
- Preserve expected contracts.
- Avoid breaking existing subclasses.
- Prefer composition when it better represents the relationship and aligns with NLib conventions.

Do not introduce inheritance solely to reuse a few methods.

Do not override existing methods in ways that violate the expected behavior of the parent class.

## 6. Modularity and Package Organization

NLib must remain modular and maintain clear package boundaries.

When adding or moving code:

- Place classes in the appropriate existing package.
- Respect frontend and backend separation.
- Keep platform-specific code in its appropriate layer.
- Avoid unnecessary dependencies between packages.
- Preserve public entry points and exports.
- Avoid introducing duplicate implementations across packages.
- Follow existing module import and export conventions.

Do not create new directories or reorganize packages without a concrete reason.

Do not move files simply to match another project's preferred structure.

## 7. Abstraction and Platform Independence

NLib aims to provide a consistent development experience across supported environments.

When developing cross-platform functionality:

- Prefer existing NLib abstractions.
- Keep platform-independent logic separate from platform-specific logic.
- Use existing adapters and bridges when available.
- Avoid exposing unnecessary native implementation details.
- Avoid coupling shared code to a specific operating system.
- Preserve consistent public APIs across supported environments whenever appropriate.

When platform-specific behavior is unavoidable, isolate it within the appropriate architectural layer.

Never assume that every platform supports the same native capabilities.

## 8. Frontend Architecture

When working on NLib frontend modules:

- Respect the existing tag and component architecture.
- Reuse existing base classes.
- Respect the DOM abstraction mechanisms.
- Preserve component lifecycle conventions.
- Respect event-management mechanisms.
- Follow the established styling architecture.
- Avoid direct DOM manipulation when an appropriate NLib abstraction exists.
- Keep UI behavior separate from unrelated business logic.
- Avoid duplicating existing components.

Do not introduce a competing component architecture without a justified reason.

## 9. Backend Architecture

When working on NLib backend modules:

- Respect existing backend abstractions.
- Preserve separation between core logic and runtime-specific implementations.
- Reuse existing database, storage, network and cryptography mechanisms.
- Respect worker and asynchronous execution architecture.
- Avoid unnecessary runtime dependencies.
- Keep server-specific behavior isolated when appropriate.
- Preserve compatibility with supported execution environments.

Do not couple general-purpose backend logic unnecessarily to a single server runtime.

## 10. Native Integration

Native platform integration must respect NLib's established architecture.

Before implementing native functionality:

- Inspect existing native bridges.
- Check existing adapters.
- Identify the correct communication layer.
- Preserve the separation between JavaScript and native code.
- Avoid duplicating native integration mechanisms.
- Avoid introducing platform-specific dependencies into shared modules.

Do not bypass an existing NLib bridge or adapter without a concrete technical justification.

## 11. Dependencies and Coupling

Keep the architecture maintainable and minimize unnecessary coupling.

You MUST:

- Reuse existing dependencies when appropriate.
- Avoid unnecessary external libraries.
- Avoid circular dependencies.
- Avoid hidden dependencies.
- Avoid tightly coupling unrelated modules.
- Preserve clear dependency direction.
- Avoid making core modules dependent on optional platform-specific features.

New dependencies must have a clear technical justification.

Do not introduce a dependency merely to replace a small functionality already available in NLib.

## 12. Backward Compatibility

Architectural changes must consider their impact on existing projects.

Before modifying a public API or architectural mechanism:

- Identify affected classes.
- Identify dependent modules.
- Check existing usage patterns.
- Evaluate breaking changes.
- Preserve compatibility whenever reasonably possible.
- Identify deprecated behavior when necessary.
- Provide a migration path for unavoidable breaking changes.

Never silently remove or change an established public contract.

## 13. Refactoring Rules

Refactoring must improve the architecture without introducing unnecessary changes.

Before refactoring:

1. Understand the current implementation.
2. Identify the actual problem.
3. Determine the scope of the change.
4. Identify affected dependencies.
5. Consider compatibility.
6. Select the smallest appropriate architectural improvement.

During refactoring:

- Preserve existing behavior unless a behavior change is explicitly intended.
- Avoid unrelated modifications.
- Avoid unnecessary renaming.
- Avoid reorganizing unrelated modules.
- Keep changes focused.
- Update affected documentation.

Do not perform large-scale architectural redesigns when a smaller correction is sufficient.

## 14. No Invented Architecture

Do not invent architectural conventions and present them as existing NLib standards.

If a new architectural mechanism is necessary:

- Explain why the current architecture is insufficient.
- Identify where the new mechanism belongs.
- Explain its responsibilities.
- Explain its dependencies.
- Explain how it integrates with existing modules.
- Evaluate its impact on existing APIs and platforms.

New architectural decisions must be explicit and justified.

## 15. Architectural Decision Transparency

For significant architectural changes, explain:

- The existing architecture involved.
- The problem being addressed.
- The proposed solution.
- Why the solution fits NLib.
- Which classes and modules are affected.
- Whether public APIs change.
- Whether compatibility is affected.
- Whether documentation must be updated.

Prefer the smallest change that solves the architectural problem correctly.

## 16. Final Verification

Before completing architectural work, verify:

- Existing architectural conventions are respected.
- Class responsibilities remain coherent.
- Inheritance and composition remain valid.
- Dependencies remain appropriate.
- No unnecessary circular dependencies were introduced.
- Package boundaries are preserved.
- Platform-specific code remains isolated.
- Existing public APIs are not unintentionally broken.
- Related documentation is consistent.
- The resulting architecture remains maintainable and extensible.

## 17. Final Rule

**Understand the architecture. Respect its principles. Extend it consistently. Never redesign without justification.**

The objective is not merely to produce functional code.

The objective is to ensure that every contribution becomes a coherent part of the NLib ecosystem and strengthens its long-term architecture.