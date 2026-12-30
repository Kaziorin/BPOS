"use client";

import React, { useState } from "react";
import { Mail, Phone, MapPin, Send, CheckCircle2 } from "lucide-react";
import { useStoreConfig } from "@/context/StoreConfigContext";
import { useTheme } from "@/context/ThemeContext";
import { useI18n } from "@/context/I18nContext";

export default function ContactPage() {
  const { config, storeName } = useStoreConfig();
  const { theme } = useTheme();
  const { t, tPhrase } = useI18n();
  const contactCfg = theme.contactPage || {};

  const displayName = storeName || "SalePay";
  const phone = contactCfg.phone || config?.tenant?.phone || "Not listed";
  const email = contactCfg.email || config?.tenant?.email || "Not listed";
  const address = contactCfg.address || config?.tenant?.address || "Dhaka, Bangladesh";
  const showInfoCard = contactCfg.showInfoCard !== false;
  const showForm = contactCfg.showForm !== false;
  const showPhone = contactCfg.showPhone !== false;
  const showEmail = contactCfg.showEmail !== false;
  const showAddress = contactCfg.showAddress !== false;
  const infoPosition = contactCfg.infoPosition || "left";

  const [form, setForm] = useState({ name: "", phone: "", message: "" });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.message.trim()) return;
    setSubmitted(true);
    setForm({ name: "", phone: "", message: "" });
  };

  return (
    <div className="min-h-[75vh] bg-[#FAF8F5] text-stone-900 py-8 sm:py-12">
      <div className="max-w-[1720px] 2xl:max-w-[1800px] mx-auto px-4 sm:px-6 md:px-8 xl:px-12 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
        {/* Store Contact Info */}
        {showInfoCard && (
        <div className={`${showForm ? "lg:col-span-4" : "lg:col-span-12"} ${infoPosition === "right" ? "lg:order-2" : "lg:order-1"} space-y-4`}>
          <div className="bg-white border border-orange-200/80 rounded-2xl p-6 sm:p-7 space-y-5 shadow-[0_2px_10px_-4px_rgba(234,88,12,0.06)]">
            <div>
              <h1 className="text-2xl font-semibold !text-stone-900">
                {(() => {
                  const fullTitle = contactCfg.title
                    ? tPhrase(contactCfg.title).trim()
                    : `${t("navbar.contact")} ${displayName}`.trim();
                  const words = fullTitle.split(/\s+/);
                  if (words.length <= 1) return fullTitle;
                  return (
                    <>
                      {words[0]}{" "}
                      <span className="text-orange-600">{words.slice(1).join(" ")}</span>
                    </>
                  );
                })()}
              </h1>
              <p className="text-xs sm:text-sm !text-stone-600 mt-1">
                {contactCfg.subtitle || "Questions about products, stock, or an order? Get in touch with our store team."}
              </p>
            </div>

            <div className="space-y-4 pt-2 text-xs">
              {showPhone && (
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#FFF1E0] border border-orange-200/80 text-orange-600 flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <div className="!text-stone-500 font-medium">Phone</div>
                  <div className="font-semibold !text-stone-900 mt-0.5">{phone}</div>
                </div>
              </div>
              )}

              {showEmail && (
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#FFF1E0] border border-orange-200/80 text-orange-600 flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <div className="!text-stone-500 font-medium">Email</div>
                  <div className="font-semibold !text-stone-900 mt-0.5">{email}</div>
                </div>
              </div>
              )}

              {showAddress && (
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#FFF1E0] border border-orange-200/80 text-orange-600 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <div className="!text-stone-500 font-medium">Location</div>
                  <div className="font-semibold !text-stone-900 mt-0.5">{address}</div>
                </div>
              </div>
              )}
            </div>
          </div>
        </div>
        )}

        {/* Message Form */}
        {showForm && (
        <div className={`${showInfoCard ? "lg:col-span-8" : "lg:col-span-12"} ${infoPosition === "right" ? "lg:order-1" : "lg:order-2"}`}>
          <div className="bg-white border border-orange-200/80 rounded-2xl p-6 sm:p-8 shadow-[0_2px_10px_-4px_rgba(234,88,12,0.06)]">
            <h2 className="text-lg font-semibold !text-stone-900 mb-4">
              {contactCfg.formTitle || "Send a Message"}
            </h2>

            {submitted ? (
              <div className="p-6 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <div className="font-semibold">{contactCfg.successTitle || "Message received"}</div>
                  <p className="text-emerald-700 mt-0.5">
                    {contactCfg.successMessage ||
                      `Thank you for contacting ${displayName}. Our team will get back to you shortly.`}
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold !text-stone-700 mb-1.5">Your Name</label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Full name"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-orange-200/80 bg-[#FAF5EE] focus:bg-white focus:border-orange-500 focus:outline-none !text-stone-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold !text-stone-700 mb-1.5">Phone / Email</label>
                    <input
                      type="text"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="017XXXXXXXX"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-orange-200/80 bg-[#FAF5EE] focus:bg-white focus:border-orange-500 focus:outline-none !text-stone-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold !text-stone-700 mb-1.5">Message</label>
                  <textarea
                    rows={5}
                    required
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder="How can we help?"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-orange-200/80 bg-[#FAF5EE] focus:bg-white focus:border-orange-500 focus:outline-none !text-stone-900"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 !text-white font-semibold transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Message</span>
                </button>
              </form>
            )}
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
