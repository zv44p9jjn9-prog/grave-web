-- Optional made-up records for a demonstration. Run once, after schema.sql.
-- Plots and QR labels are added by upgrade-2.sql.
insert or ignore into feedback_management (id, name, email, message, rating) values
 (1,'Emma Clarke','emma@example.com','The map made it easy to find my grandmother.',5),
 (2,'Lucas Meyer','lucas@example.com','Please add more benches near section B.',4);
insert or ignore into announcement_management (id, title, body, category, pinned, status, author) values
 (1,'Spring clean-up day','Volunteers meet at the main gate at 9 AM.','Event',1,'published','Office');
insert or ignore into cemetery_info (id, name, address) values (1,'GRAVE Memorial Park','12 Oak Hill Road, Portland, OR');
