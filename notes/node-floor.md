# The Node.js floor of the site and of the package

Astro 7.4.7 needs Node.js 22.23.4 or later. It has the repair of GHSA-r3h5-4585-7x3w and GHSA-mh32-jxcr-mh9f. The
package `ireko` keeps its floor of 22.12, because a higher floor is a breaking change for its users.

The CI workflow runs all checks on Node.js 22.12, and the checks of the site do not start there. Thus the check
`ci / checks (ubuntu-latest, node 22.12)` stays red until a maintainer applies the change of the workflow:

```sh
git apply notes/node-floor.workflow.patch
```

The patch does two things in `.github/workflows/ci.yml`:

- The job `ci` runs all checks on Node.js 22.23.4, 24 and 26.
- The new job `floor` builds each package on 22.12, and runs the type check, the tests and the smoke test there. It
  leaves out the site.

Remove this file and the patch in the commit that applies the patch.
