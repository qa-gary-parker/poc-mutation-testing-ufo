import { describe, expect, it } from "vitest";
import {
  cleanDoubleSlashes,
  filterQuery,
  getQuery,
  hasLeadingSlash,
  hasProtocol,
  hasTrailingSlash,
  isEmptyURL,
  isEqual,
  isNonEmptyURL,
  isRelative,
  isSamePath,
  isScriptProtocol,
  joinRelativeURL,
  joinURL,
  normalizeURL,
  resolveURL,
  withBase,
  withFragment,
  withHttp,
  withHttps,
  withLeadingSlash,
  withProtocol,
  withQuery,
  withTrailingSlash,
  withoutBase,
  withoutFragment,
  withoutHost,
  withoutLeadingSlash,
  withoutProtocol,
  withoutTrailingSlash,
} from "../src";

describe("predicates", () => {
  it("isRelative", () => {
    expect(isRelative("./a")).toBe(true);
    expect(isRelative("../a")).toBe(true);
    expect(isRelative("/a")).toBe(false);
    expect(isRelative("a")).toBe(false);
    expect(isRelative(".a")).toBe(false);
  });

  it("hasProtocol", () => {
    expect(hasProtocol("https://a.com")).toBe(true);
    expect(hasProtocol("//a.com")).toBe(false);
    expect(hasProtocol("//a.com", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("//a.com", true)).toBe(true);
    expect(hasProtocol("\\\\a.com", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("data:text/plain")).toBe(true);
    expect(hasProtocol("data:text/plain", { strict: true })).toBe(false);
    expect(hasProtocol("http://a", { strict: true })).toBe(true);
    expect(hasProtocol("http:\\a", { strict: true })).toBe(true);
    expect(hasProtocol("a:/b", { strict: true })).toBe(false);
    expect(hasProtocol("/path")).toBe(false);
    expect(hasProtocol("")).toBe(false);
  });

  it("isScriptProtocol", () => {
    expect(isScriptProtocol("javascript:")).toBe(true);
    expect(isScriptProtocol("JavaScript:")).toBe(true);
    expect(isScriptProtocol(" \0data:")).toBe(true);
    expect(isScriptProtocol("blob:")).toBe(true);
    expect(isScriptProtocol("vbscript:")).toBe(true);
    expect(isScriptProtocol("https:")).toBe(false);
    expect(isScriptProtocol("javascript")).toBe(false);
    expect(isScriptProtocol("xjavascript:")).toBe(false);
    expect(isScriptProtocol("")).toBe(false);
    expect(isScriptProtocol(undefined)).toBe(false);
  });

  it("isEmptyURL / isNonEmptyURL", () => {
    expect(isEmptyURL("")).toBe(true);
    expect(isEmptyURL("/")).toBe(true);
    expect(isEmptyURL("/a")).toBe(false);
    expect(isNonEmptyURL("")).toBeFalsy();
    expect(isNonEmptyURL("/")).toBeFalsy();
    expect(isNonEmptyURL("a")).toBeTruthy();
  });

  it("hasLeadingSlash / hasTrailingSlash", () => {
    expect(hasLeadingSlash("/a")).toBe(true);
    expect(hasLeadingSlash("a")).toBe(false);
    expect(hasLeadingSlash()).toBe(false);
    expect(hasTrailingSlash("a/")).toBe(true);
    expect(hasTrailingSlash("a")).toBe(false);
    expect(hasTrailingSlash()).toBe(false);
    expect(hasTrailingSlash("/a/?q", true)).toBe(true);
    expect(hasTrailingSlash("/a/#h", true)).toBe(true);
    expect(hasTrailingSlash("/a?q", true)).toBe(false);
    expect(hasTrailingSlash("/a/", true)).toBe(true);
    expect(hasTrailingSlash("/a?q/", false)).toBe(true);
  });
});

describe("slashes", () => {
  it("withoutTrailingSlash", () => {
    expect(withoutTrailingSlash("/a/")).toBe("/a");
    expect(withoutTrailingSlash("/a")).toBe("/a");
    expect(withoutTrailingSlash("/")).toBe("/");
    expect(withoutTrailingSlash("")).toBe("/");
    expect(withoutTrailingSlash()).toBe("/");
    expect(withoutTrailingSlash("/a//")).toBe("/a/");
    expect(withoutTrailingSlash("/a/?q=1", true)).toBe("/a?q=1");
    expect(withoutTrailingSlash("/a/#h", true)).toBe("/a#h");
    expect(withoutTrailingSlash("/a/?q=1#h", true)).toBe("/a?q=1#h");
    expect(withoutTrailingSlash("/a?q=1", true)).toBe("/a?q=1");
    expect(withoutTrailingSlash("/?q=1", true)).toBe("/?q=1");
    expect(withoutTrailingSlash("/#h", true)).toBe("/#h");
    expect(withoutTrailingSlash("", true)).toBe("/");
    expect(withoutTrailingSlash("/a/?x=/b?c", true)).toBe("/a?x=/b?c");
  });

  it("withTrailingSlash", () => {
    expect(withTrailingSlash("/a")).toBe("/a/");
    expect(withTrailingSlash("/a/")).toBe("/a/");
    expect(withTrailingSlash("")).toBe("/");
    expect(withTrailingSlash()).toBe("/");
    expect(withTrailingSlash("/a?q=1", true)).toBe("/a/?q=1");
    expect(withTrailingSlash("/a#h", true)).toBe("/a/#h");
    expect(withTrailingSlash("/a?q=1#h", true)).toBe("/a/?q=1#h");
    expect(withTrailingSlash("/a/?q=1", true)).toBe("/a/?q=1");
    expect(withTrailingSlash("#h", true)).toBe("#h");
    expect(withTrailingSlash("", true)).toBe("/");
    expect(withTrailingSlash("/a?x=1?y=2", true)).toBe("/a/?x=1?y=2");
  });

  it("withLeadingSlash / withoutLeadingSlash", () => {
    expect(withLeadingSlash("a")).toBe("/a");
    expect(withLeadingSlash("/a")).toBe("/a");
    expect(withLeadingSlash()).toBe("/");
    expect(withoutLeadingSlash("/a")).toBe("a");
    expect(withoutLeadingSlash("a")).toBe("a");
    expect(withoutLeadingSlash("/")).toBe("/");
    expect(withoutLeadingSlash("")).toBe("/");
    expect(withoutLeadingSlash()).toBe("/");
    expect(withoutLeadingSlash("//a")).toBe("/a");
  });

  it("cleanDoubleSlashes", () => {
    expect(cleanDoubleSlashes("//foo//bar//")).toBe("/foo/bar/");
    expect(cleanDoubleSlashes("http://a.com//b///c")).toBe("http://a.com/b/c");
    expect(cleanDoubleSlashes("http://a.com/x//http://b.com//")).toBe(
      "http://a.com/x/http://b.com/",
    );
    expect(cleanDoubleSlashes("")).toBe("");
    expect(cleanDoubleSlashes()).toBe("");
    expect(cleanDoubleSlashes("/a/b")).toBe("/a/b");
  });
});

describe("base", () => {
  it("withBase", () => {
    expect(withBase("/foo/bar", "/foo")).toBe("/foo/bar");
    expect(withBase("/foo/bar", "/baz")).toBe("/baz/foo/bar");
    expect(withBase("/foo", "/foo")).toBe("/foo");
    expect(withBase("/foo?x=1", "/foo")).toBe("/foo?x=1");
    expect(withBase("/foo/bar", "/foo/")).toBe("/foo/bar");
    expect(withBase("/foobar", "/foo")).toBe("/foo/foobar");
    expect(withBase("/a", "")).toBe("/a");
    expect(withBase("/a", "/")).toBe("/a");
    expect(withBase("http://x.com/a", "/base")).toBe("http://x.com/a");
    expect(withBase("a", "/base")).toBe("/base/a");
  });

  it("withoutBase", () => {
    expect(withoutBase("/foo/bar", "/foo")).toBe("/bar");
    expect(withoutBase("/foo", "/foo")).toBe("/");
    expect(withoutBase("/foo/", "/foo")).toBe("/");
    expect(withoutBase("/foo?x=1", "/foo")).toBe("/?x=1");
    expect(withoutBase("/foo/bar", "/foo/")).toBe("/bar");
    expect(withoutBase("/foobar", "/foo")).toBe("/foobar");
    expect(withoutBase("/other", "/foo")).toBe("/other");
    expect(withoutBase("/a", "")).toBe("/a");
    expect(withoutBase("/a", "/")).toBe("/a");
    expect(withoutBase("/legacy//evil.com", "/legacy")).toBe("/evil.com");
    expect(withoutBase("/legacy///evil.com/x", "/legacy")).toBe("/evil.com/x");
  });
});

describe("query helpers", () => {
  it("withQuery", () => {
    expect(withQuery("/foo?page=a", { token: "secret" })).toBe(
      "/foo?page=a&token=secret",
    );
    expect(withQuery("/foo?a=1", { a: 2 })).toBe("/foo?a=2");
    expect(withQuery("/foo?a=1", { a: undefined })).toBe("/foo");
    expect(withQuery("/foo?a=1#h", { b: "x y" })).toBe("/foo?a=1&b=x+y#h");
    expect(withQuery("/foo", {})).toBe("/foo");
    expect(withQuery("http://h.com/p", { t: ["a", "b"] })).toBe(
      "http://h.com/p?t=a&t=b",
    );
    expect(withQuery("/foo", { n: null })).toBe("/foo?n");
  });

  it("filterQuery", () => {
    expect(filterQuery("/foo?bar=1&baz=2", (k) => k !== "bar")).toBe(
      "/foo?baz=2",
    );
    expect(filterQuery("/foo?bar=1", () => false)).toBe("/foo");
    expect(filterQuery("/foo", () => false)).toBe("/foo");
    expect(filterQuery("/foo?a=1&a=2&b=3#h", (_k, v) => Array.isArray(v))).toBe(
      "/foo?a=1&a=2#h",
    );
  });

  it("getQuery", () => {
    expect(getQuery("http://foo.com/foo?test=123&unicode=%E5%A5%BD")).toEqual({
      test: "123",
      unicode: "好",
    });
    expect(getQuery("/foo")).toEqual({});
    expect(getQuery("/foo?a=1&a=2#h")).toEqual({ a: ["1", "2"] });
  });
});

describe("joinURL", () => {
  it("joins", () => {
    expect(joinURL("a", "/b", "/c")).toBe("a/b/c");
    expect(joinURL("/a/", "b/")).toBe("/a/b/");
    expect(joinURL("", "b")).toBe("b");
    expect(joinURL("", "")).toBe("");
    expect(joinURL("a")).toBe("a");
    expect(joinURL("a", "", "/", "b")).toBe("a/b");
    expect(joinURL("a", "./b")).toBe("a/b");
    expect(joinURL("/", "a")).toBe("/a");
    expect(joinURL("http://x.com", "a", "b")).toBe("http://x.com/a/b");
  });

  it("joinRelativeURL", () => {
    expect(joinRelativeURL("/a", "../b", "./c")).toBe("/b/c");
    expect(joinRelativeURL("a", "b")).toBe("a/b");
    expect(joinRelativeURL("./a", "b")).toBe("./a/b");
    expect(joinRelativeURL("a/", "b/")).toBe("a/b/");
    expect(joinRelativeURL("")).toBe("");
    expect(joinRelativeURL("/", "")).toBe("/");
    expect(joinRelativeURL("a", "", "/", "b")).toBe("a/b");
    expect(joinRelativeURL("http://x.com", "a")).toBe("http://x.com/a");
    expect(joinRelativeURL("http://x.com", "..", "a")).toBe("http://x.com/a");
    expect(joinRelativeURL("http://x.com/a", "../b")).toBe("http://x.com/b");
    expect(joinRelativeURL("/a", "b")).toBe("/a/b");
  });
});

describe("protocol helpers", () => {
  it("withHttp / withHttps / withoutProtocol", () => {
    expect(withHttp("https://a.com")).toBe("http://a.com");
    expect(withHttp("a.com")).toBe("http://a.com");
    expect(withHttps("http://a.com/x")).toBe("https://a.com/x");
    expect(withHttps("//a.com")).toBe("https://a.com");
    expect(withHttps("///a.com")).toBe("https://a.com");
    expect(withoutProtocol("http://a.com")).toBe("a.com");
    expect(withoutProtocol("a.com")).toBe("a.com");
  });

  it("withProtocol", () => {
    expect(withProtocol("http://a.com", "ftp://")).toBe("ftp://a.com");
    expect(withProtocol("a.com", "ftp://")).toBe("ftp://a.com");
    expect(withProtocol("mailto:a@b.c", "x://")).toBe("x://a@b.c");
    expect(withProtocol("", "x://")).toBe("x://");
  });
});

describe("normalizeURL", () => {
  it("normalizes", () => {
    expect(normalizeURL("test?query=123 123#hash, test")).toBe(
      "test?query=123+123#hash,%20test",
    );
    expect(normalizeURL("http://localhost:3000")).toBe("http://localhost:3000");
    expect(normalizeURL("/a b/c")).toBe("/a%20b/c");
    expect(normalizeURL("/a%2Fb")).toBe("/a%2Fb");
    expect(normalizeURL("/a?x=1&&y")).toBe("/a?x=1&y");
    expect(normalizeURL("http://münchen.de/")).toBe(
      "http://xn--mnchen-3ya.de/",
    );
    expect(normalizeURL("http://u:p@a.com/x")).toBe("http://u:p@a.com/x");
  });
});

describe("resolveURL", () => {
  it("resolves", () => {
    expect(resolveURL("http://foo.com/foo?test=123#token", "bar", "baz")).toBe(
      "http://foo.com/foo/bar/baz?test=123#token",
    );
    expect(resolveURL("/a")).toBe("/a");
    expect(resolveURL()).toBe("");
    expect(resolveURL("/a", "", "/")).toBe("/a");
    expect(resolveURL("/a?x=1", "b?y=2")).toBe("/a/b?x=1&y=2");
    expect(resolveURL("/a?x=1", "b?x=2")).toBe("/a/b?x=2");
    expect(resolveURL("/a", "b?y=2")).toBe("/a/b?y=2");
    expect(resolveURL("/a#one", "b#two")).toBe("/a/b#two");
    expect(resolveURL("/a#one", "b#")).toBe("/a/b#one");
    expect(resolveURL("/a", "b?")).toBe("/a/b");
    expect(resolveURL("/a?x=1", "b?")).toBe("/a/b?x=1");
  });

  it("throws on non-string base", () => {
    expect(() => resolveURL(123 as any)).toThrow(TypeError);
    expect(() => resolveURL(123 as any)).toThrow(
      "URL input should be string received number (123)",
    );
  });
});

describe("equality", () => {
  it("isSamePath", () => {
    expect(isSamePath("/foo", "/foo/")).toBe(true);
    expect(isSamePath("/foo bar", "/foo%20bar")).toBe(true);
    expect(isSamePath("/foo", "/bar")).toBe(false);
    expect(isSamePath("", "/")).toBe(true);
    expect(isSamePath("/a", "a")).toBe(false);
  });

  it("isEqual", () => {
    expect(isEqual("/foo", "foo")).toBe(true);
    expect(isEqual("foo/", "foo")).toBe(true);
    expect(isEqual("/foo bar", "/foo%20bar")).toBe(true);
    expect(isEqual("/foo", "foo", { leadingSlash: true })).toBe(false);
    expect(isEqual("foo/", "foo", { trailingSlash: true })).toBe(false);
    expect(isEqual("/foo bar", "/foo%20bar", { encoding: true })).toBe(false);
    expect(
      isEqual("/a", "/a", {
        leadingSlash: true,
        trailingSlash: true,
        encoding: true,
      }),
    ).toBe(true);
    expect(isEqual("/a", "/b")).toBe(false);
  });
});

describe("fragment / host", () => {
  it("withFragment", () => {
    expect(withFragment("/foo", "bar")).toBe("/foo#bar");
    expect(withFragment("/foo#bar", "baz")).toBe("/foo#baz");
    expect(withFragment("/foo#bar", "")).toBe("/foo#bar");
    expect(withFragment("/foo#bar", "#")).toBe("/foo#bar");
    expect(withFragment("/foo?q=1", "a b")).toBe("/foo?q=1#a%20b");
  });

  it("withoutFragment", () => {
    expect(withoutFragment("http://e.com/foo?q=123#bar")).toBe(
      "http://e.com/foo?q=123",
    );
    expect(withoutFragment("/foo")).toBe("/foo");
    expect(withoutFragment("/foo#a#b")).toBe("/foo");
  });

  it("withoutHost", () => {
    expect(withoutHost("http://e.com/foo?q=123#bar")).toBe("/foo?q=123#bar");
    expect(withoutHost("http://e.com")).toBe("/");
    expect(withoutHost("/foo")).toBe("/foo");
    expect(withoutHost("//e.com/a")).toBe("/a");
  });
});
