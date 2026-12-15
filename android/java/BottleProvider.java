package com.sirbigsad.smalltown;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;

/** Hands the town in a bottle (stage S0.5, Y81) to the app picked in the share sheet: read-only, only files in
 *  cache/bottle/, and only to an app the share gave permission to. Our own small provider, because the build has
 *  no androidx (no FileProvider). */
public class BottleProvider extends ContentProvider {
    static final String AUTH = "com.sirbigsad.smalltown.bottle", DIR = "bottle";

    static Uri uri(String name) { return Uri.parse("content://" + AUTH + "/" + Uri.encode(name)); }

    private File file(Uri u) throws FileNotFoundException {
        String n = u == null ? null : u.getLastPathSegment();
        if (n == null || !n.matches("[A-Za-z0-9._-]{1,120}") || n.startsWith(".")) throw new FileNotFoundException("not here");
        File f = new File(new File(getContext().getCacheDir(), DIR), n);
        if (!f.exists()) throw new FileNotFoundException("gone");
        return f;
    }

    @Override public boolean onCreate() { return true; }

    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        if (mode == null || !mode.equals("r")) throw new FileNotFoundException("read only");
        return ParcelFileDescriptor.open(file(u), ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override public String getType(Uri u) { return "application/zip"; }

    /** Email and chat apps ask for the file's name and size before attaching it. */
    @Override public Cursor query(Uri u, String[] cols, String sel, String[] args, String order) {
        File f;
        try { f = file(u); } catch (FileNotFoundException e) { return null; }
        MatrixCursor c = new MatrixCursor(new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE });
        c.addRow(new Object[] { f.getName(), f.length() });
        return c;
    }

    @Override public Uri insert(Uri u, ContentValues v) { return null; }

    @Override public int delete(Uri u, String sel, String[] args) { return 0; }

    @Override public int update(Uri u, ContentValues v, String sel, String[] args) { return 0; }
}
