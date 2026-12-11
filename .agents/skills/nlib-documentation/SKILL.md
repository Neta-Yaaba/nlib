---
name: nlib-documentation
description: Enforces documentation-first development when working with NLib. Requires AI agents to consult official NLib documentation and source code, verify API signatures and behavior, respect documented conventions, and never invent undocumented classes, methods, properties or variables.
---

# NLib Documentation

## 1. Fundamental Principle

The official NLib documentation is the primary reference for understanding and using the NLib ecosystem.

Whenever working on a project that uses NLib, you MUST consult and respect its documentation before using its classes, methods, properties, variables, components or architectural mechanisms.

Never rely exclusively on assumptions, general programming knowledge, familiarity with other libraries or conventions from other frameworks.

**NLib must be understood according to its own documentation and actual implementation.**

## 2. Documentation Priority

When searching for information about NLib, follow this priority order:

1. Official documentation for the relevant NLib version.
2. Actual NLib source code corresponding to that version.
3. Official NLib examples and usage demonstrations.
4. Existing tests and implementation references, when available.
5. Existing project code using NLib.
6. General programming knowledge, only when the information is not covered by NLib resources.

If documentation and source code appear inconsistent, investigate the discrepancy instead of arbitrarily choosing one.

The actual implementation determines what the software currently supports, while the official documentation defines the intended public API and usage.

## 3. Mandatory Documentation Inspection

Before using an NLib API, verify the relevant information:

- Class name and responsibility.
- Constructor signature and accepted arguments.
- Public methods and their parameters.
- Return types and return values.
- Properties and their accessibility.
- Static versus instance members.
- Inheritance and composition.
- Events and callback signatures.
- Accepted configuration options.
- Default values.
- Exceptions and error-handling behavior.
- Dependencies and required imports.
- Platform compatibility.
- Relevant usage examples.

Never invent missing information.

If a signature or behavior cannot be verified, explicitly state that it remains unverified.

## 4. API Accuracy

Use NLib APIs exactly as they are defined.

You MUST NOT:

- Invent class names.
- Invent method names.
- Invent properties or variables.
- Invent constructor parameters.
- Assume that a method is static.
- Assume that a method returns a Promise.
- Assume that a method accepts configuration options.
- Change parameter order without verification.
- Assume undocumented default values.
- Assume that a class supports every platform.
- Use methods from another version of NLib without checking compatibility.

Do not modify an existing API's usage based on assumptions.

## 5. Version Compatibility

Always consider the NLib version used by the project.

Before recommending or using an API:

- Identify the relevant NLib version when possible.
- Check whether the API exists in that version.
- Verify whether its signature has changed.
- Check whether the API is deprecated.
- Check whether a replacement exists.
- Avoid using APIs introduced in newer versions when the project uses an older version.

Never silently mix APIs from different NLib versions.

If the version cannot be determined, explicitly mention the uncertainty.

## 6. Documentation Before Implementation

When developing a feature with NLib:

1. Identify the relevant classes.
2. Find their official documentation.
3. Read the relevant methods and properties.
4. Verify their actual implementation when necessary.
5. Understand their intended usage.
6. Use the documented API correctly.
7. Follow existing examples and conventions.

Do not write code based on an incomplete understanding of the API.

## 7. Documentation During Code Modification

When modifying existing NLib code:

- Preserve existing documentation when it remains accurate.
- Update documentation when behavior changes.
- Document newly introduced public APIs.
- Correct outdated examples.
- Keep parameter descriptions synchronized with actual signatures.
- Document return values and possible exceptions.
- Document inheritance and dependencies.
- Avoid documenting behavior that is not implemented.
- Never remove useful documentation without justification.

Documentation and implementation must remain consistent.

## 8. JSDoc Standards

For JavaScript code, follow professional and consistent JSDoc conventions.

Document relevant elements, including:

- Files and modules.
- Classes.
- Constructors.
- Public methods.
- Parameters.
- Return values.
- Properties.
- Exceptions.
- Dependencies.
- Events.
- Examples.
- Type definitions.
- Important internal mechanisms when necessary.

Use appropriate JSDoc tags, such as:

- `@file`
- `@module`
- `@class`
- `@classdesc`
- `@extends`
- `@param`
- `@returns`
- `@throws`
- `@property`
- `@typedef`
- `@callback`
- `@example`
- `@see`
- `@deprecated`
- `@since`
- `@requires`

Do not add unnecessary tags or duplicate information.

Documentation must describe the real implementation, not an imagined API.

## 9. Examples Must Be Valid

Every code example involving NLib must respect the actual API.

Before presenting an example:

- Verify the imports.
- Verify the class names.
- Verify constructor arguments.
- Verify method calls.
- Verify parameter types.
- Verify expected return values.
- Verify asynchronous behavior.
- Verify platform requirements.

Never provide hypothetical code as though it were tested or officially supported.

If an example is illustrative rather than verified, explicitly identify it as such.

## 10. Handling Missing Documentation

If the required documentation does not exist:

1. Search the source code.
2. Inspect the class and its related dependencies.
3. Determine the actual behavior.
4. Distinguish verified behavior from assumptions.
5. Avoid inventing undocumented APIs.
6. If appropriate, recommend documenting the missing functionality.

When a new public API is introduced, recommend adding its documentation as part of the implementation.

## 11. Documentation and Architecture Consistency

Documentation must respect the NLib architecture.

Do not introduce documentation conventions that contradict existing NLib standards.

Respect:

- Package organization.
- Module boundaries.
- Naming conventions.
- Class responsibilities.
- Inheritance patterns.
- Public and private APIs.
- Cross-platform architecture.
- Existing documentation structure.

Do not reorganize the documentation unnecessarily.

## 12. Final Verification

Before completing any task involving NLib, verify:

- All referenced APIs actually exist.
- All method signatures are correct.
- All properties are used appropriately.
- All examples follow the actual implementation.
- No unsupported behavior has been presented as fact.
- Documentation corresponds to the relevant version.
- New or modified public APIs are adequately documented.

## 13. Final Rule

**Read the documentation. Verify the implementation. Respect the API. Never invent.**

The objective is not simply to make code work.

The objective is to ensure that every use of NLib is accurate, consistent, documented and aligned with the actual NLib ecosystem.