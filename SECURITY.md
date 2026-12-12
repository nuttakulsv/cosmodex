# Security policy

Please report vulnerabilities privately through [GitHub security advisories](https://github.com/nuttakulsv/cosmodex/security/advisories/new). Include the affected endpoint, a minimal request with fictional data and the impact you observed. Leave personal information and credentials out of the report.

The application processes requests in memory. It does not write submitted data or IP addresses to an application database or application logs. Your IP address is used for short-lived rate limiting. Cloudflare, our infrastructure provider, may process network and request metadata under its own privacy and security policies. Avoid including sensitive information in URLs. The application stores no secrets.

Archive columns can contain links and formatting markup from external sources. Render strings as text. The documentation uses text nodes for these values. The Worker resolves catalog IDs before looking up a record and does not forward arbitrary paths to its asset binding.
