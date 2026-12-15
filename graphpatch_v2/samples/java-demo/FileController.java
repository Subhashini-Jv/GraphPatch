package demo;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import javax.servlet.http.HttpServletRequest;

public class FileController {

    private static final File ROOT = new File("/srv/uploads");

    // CWE-22: the file name comes straight from the request
    public InputStream download(HttpServletRequest request) throws IOException {
        String name = request.getParameter("file");
        File target = new File(ROOT, name);
        return new FileInputStream(target);
    }
}
