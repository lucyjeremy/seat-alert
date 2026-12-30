package com.seatalert.course;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.emptyString;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class CourseApiTest {

	@Autowired
	private MockMvc mockMvc;

	@Test
	void 가짜_과목_목록을_보내준다() throws Exception {
		mockMvc.perform(get("/api/courses"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(40)))
				.andExpect(jsonPath("$[*].code", everyItem(startsWith("DEMO"))))
				.andExpect(jsonPath("$[0].id").isNumber())
				.andExpect(jsonPath("$[0].section").value("001"))
				.andExpect(jsonPath("$[0].name").isNotEmpty())
				.andExpect(jsonPath("$[0].category").isNotEmpty())
				.andExpect(jsonPath("$[0].professor").isNotEmpty())
				.andExpect(jsonPath("$[0].schedule").isNotEmpty())
				.andExpect(jsonPath("$[0].credits").isNumber())
				.andExpect(jsonPath("$[0].capacity").isNumber())
				.andExpect(jsonPath("$[*].details.classType", everyItem(not(emptyString()))))
				.andExpect(jsonPath("$[*].details.department", everyItem(not(emptyString()))))
				.andExpect(jsonPath("$[0].details.theoryHours").isNumber())
				.andExpect(jsonPath("$[0].details.language").isString())
				.andExpect(jsonPath("$[0].seatsLeft").doesNotExist()) // 여석은 따로 보낸다
				.andExpect(header().string("Cache-Control", containsString("max-age=600")))
				.andExpect(header().string("CDN-Cache-Control", "max-age=600"));
	}

	@Test
	void 사람마다_다른_답은_중간에서_갖고_있지_않게_한다() throws Exception {
		for (String path : new String[] { "/api/favorites", "/api/alert-schedule", "/api/admin/status" }) {
			mockMvc.perform(get(path))
					.andExpect(header().string("Cache-Control", containsString("no-store")))
					.andExpect(header().doesNotExist("CDN-Cache-Control"));
		}
	}
}
