"use client";

import AdminPageHeader from "@/app/admin/components/AdminPageHeader";
import { useAdminToast } from "@/app/admin/components/AdminToast";
import ProfileForm from "@/app/admin/forms/ProfileForm";
import { Column } from "@once-ui-system/core";
import { useRouter } from "next/navigation";

export default function ProfileManager({ profile }: { profile: any }) {
  const router = useRouter();
  const { showToast } = useAdminToast();

  return (
    <Column gap="24" fillWidth>
      <AdminPageHeader
        title="Profile & Personal Bio"
        description="Ubah avatar, informasi diri, kontak, dan narasi biografi dwibahasa."
      />

      <ProfileForm
        profile={profile}
        onSave={() => {
          showToast("success", "Profil & Bio berhasil diperbarui!");
          router.refresh();
        }}
      />
    </Column>
  );
}
