import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { deleteStorageFile } from "@/utils/storage-helpers";
import { AdminLayout } from "@/components/AdminLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Trash2, Wallet, UploadCloud, X, Pencil, Plus } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  FINANCE_MANAGEMENT_KEY,
  FinanceMember,
  parseFinanceMembers,
} from "@/lib/financeManagement";

async function saveFinanceMembersToStats(members: FinanceMember[]) {
  const payload = JSON.stringify(members);
  const { data: existing, error: fetchError } = await supabase
    .from("site_stats")
    .select("id")
    .eq("key", FINANCE_MANAGEMENT_KEY)
    .maybeSingle();

  if (fetchError) throw fetchError;

  if (existing?.id) {
    const { error } = await supabase
      .from("site_stats")
      .update({ value: payload })
      .eq("id", existing.id);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("site_stats")
      .insert([{ key: FINANCE_MANAGEMENT_KEY, value: payload }]);
    if (error) throw error;
  }
}

const AdminFinanceManagement = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile && droppedFile.type.startsWith("image/")) {
      setFile(droppedFile);
      setImageUrl("");
    } else {
      toast({ title: "Please drop a valid image file", variant: "destructive" });
    }
  };

  const { data: members = [], isLoading } = useQuery({
    queryKey: ["admin-finance-management"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("site_stats")
        .select("value")
        .eq("key", FINANCE_MANAGEMENT_KEY)
        .maybeSingle();
      if (error) throw error;
      return parseFinanceMembers(data?.value);
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      setIsUploading(true);
      let finalImageUrl = imageUrl.trim();

      if (file) {
        try {
          const fileExt = file.name.split(".").pop();
          const filePath = `finance_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${fileExt}`;

          const { error: uploadError } = await supabase.storage
            .from("gallery")
            .upload(filePath, file);

          if (uploadError) throw uploadError;

          const { data: publicUrlData } = supabase.storage
            .from("gallery")
            .getPublicUrl(filePath);

          finalImageUrl = publicUrlData.publicUrl;
        } catch (error: any) {
          toast({ title: "Failed to upload image", description: error.message, variant: "destructive" });
          setIsUploading(false);
          throw error;
        }
      }

      const nextList: FinanceMember[] = editId
        ? members.map((m) =>
            m.id === editId
              ? { ...m, name: name.trim(), role: role.trim(), image_url: finalImageUrl }
              : m
          )
        : [
            ...members,
            {
              id: `fin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: name.trim(),
              role: role.trim(),
              image_url: finalImageUrl,
              created_at: new Date().toISOString(),
            },
          ];

      await saveFinanceMembersToStats(nextList);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-finance-management"] });
      qc.invalidateQueries({ queryKey: ["finance_management"] });
      qc.invalidateQueries({ queryKey: ["site-stats"] });
      toast({
        title: editId
          ? "Finance member updated successfully!"
          : "Finance member added successfully!",
      });
      resetForm();
      setDialogOpen(false);
      setIsUploading(false);
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
      setIsUploading(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (item: FinanceMember) => {
      const nextList = members.filter((m) => m.id !== item.id);
      await saveFinanceMembersToStats(nextList);
      await deleteStorageFile(item.image_url, "gallery");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-finance-management"] });
      qc.invalidateQueries({ queryKey: ["finance_management"] });
      qc.invalidateQueries({ queryKey: ["site-stats"] });
      toast({ title: "Finance member removed!" });
    },
    onError: (err: any) => {
      toast({
        title: "Failed to remove finance member",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setName("");
    setRole("");
    setImageUrl("");
    setFile(null);
    setEditId(null);
  };

  const handleOpenEdit = (member: FinanceMember) => {
    setEditId(member.id);
    setName(member.name);
    setRole(member.role);
    setImageUrl(member.image_url);
    setFile(null);
    setDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !role.trim()) {
      toast({
        title: "Required fields missing",
        description: "Name and Role are required.",
        variant: "destructive",
      });
      return;
    }
    if (!imageUrl.trim() && !file) {
      toast({
        title: "Image missing",
        description: "Please provide an image URL or upload a file.",
        variant: "destructive",
      });
      return;
    }
    saveMutation.mutate();
  };

  return (
    <AdminLayout>
      <div className="flex items-center justify-between mb-6 gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-display font-bold">School Finance Management</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage members displayed in the School Finance Management section on the About page.
          </p>
        </div>
        <Dialog
          open={dialogOpen}
          onOpenChange={(o) => {
            if (!o) resetForm();
            setDialogOpen(o);
          }}
        >
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" /> Add Finance Member
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {editId ? "Edit Finance Member" : "Add Finance Member"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-6 pt-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="fin-name">Name</Label>
                  <Input
                    id="fin-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Ram Prasad Sharma"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="fin-role">Role / Position</Label>
                  <Input
                    id="fin-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="e.g. Accountant / Finance Head"
                    required
                  />
                </div>
              </div>

              <div
                className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
                  isDragging
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50"
                }`}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
              >
                {file ? (
                  <div className="flex items-center justify-center gap-4">
                    <div className="bg-primary/10 text-primary p-2 rounded-full">
                      <Wallet className="w-5 h-5" />
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-medium truncate max-w-[200px]">
                        {file.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setFile(null)}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1">
                    <div className="bg-primary/10 text-primary p-2 rounded-full mb-1">
                      <UploadCloud className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-semibold">
                      Drag & drop or click to upload
                    </p>
                    <Input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      id="fin-file-upload"
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          setFile(e.target.files[0]);
                          setImageUrl("");
                        }
                      }}
                    />
                    <Label htmlFor="fin-file-upload" className="cursor-pointer">
                      <span className="text-xs text-primary hover:underline">
                        Browse from computer
                      </span>
                    </Label>
                  </div>
                )}
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-muted-foreground">
                    OR PROVIDE URL
                  </span>
                </div>
              </div>

              <div>
                <Label htmlFor="fin-image-url">Image URL</Label>
                <Input
                  id="fin-image-url"
                  value={imageUrl}
                  onChange={(e) => {
                    setImageUrl(e.target.value);
                    if (e.target.value) setFile(null);
                  }}
                  placeholder="https://example.com/image.jpg"
                  disabled={!!file}
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={saveMutation.isPending || isUploading}
              >
                {saveMutation.isPending || isUploading
                  ? "Saving..."
                  : editId
                  ? "Update Finance Member"
                  : "Add to Finance Management"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Loading finance management members...</p>
      ) : !members.length ? (
        <p className="text-muted-foreground">No finance management members added yet.</p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {members.map((member) => (
            <Card key={member.id} className="overflow-hidden group relative flex flex-col">
              <div className="relative aspect-[3/4] w-full">
                <img
                  src={member.image_url}
                  alt={member.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-end p-3 gap-2">
                  <Button
                    size="icon"
                    variant="secondary"
                    className="h-8 w-8"
                    onClick={() => handleOpenEdit(member)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="icon" variant="destructive" className="h-8 w-8">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete {member.name}?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will remove them from the School Finance Management section.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => deleteMutation.mutate(member)}>
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
              <div className="p-4 bg-background">
                <h3 className="font-semibold text-lg truncate">{member.name}</h3>
                <p className="text-muted-foreground text-sm truncate">{member.role}</p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminFinanceManagement;
