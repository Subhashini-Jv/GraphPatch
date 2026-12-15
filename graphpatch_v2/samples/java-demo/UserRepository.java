package demo;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import javax.servlet.http.HttpServletRequest;

public class UserRepository {

    private final Connection connection;

    public UserRepository(Connection connection) {
        this.connection = connection;
    }

    // CWE-89: the user name from the request is concatenated into the query
    public ResultSet findByName(HttpServletRequest request) throws SQLException {
        String name = request.getParameter("name");
        Statement stmt = connection.createStatement();
        return stmt.executeQuery("SELECT id, email FROM users WHERE name = '" + name + "'");
    }

    // CWE-89: same flaw through a variable, with a LIKE pattern
    public ResultSet search(HttpServletRequest request) throws SQLException {
        String term = request.getParameter("q");
        String sql = "SELECT id, title FROM products WHERE title LIKE '%" + term + "%' ORDER BY id";
        Statement stmt = connection.createStatement();
        return stmt.executeQuery(sql);
    }
}
